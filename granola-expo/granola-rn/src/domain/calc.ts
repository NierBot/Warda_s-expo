import type { Component, Order, Product, Promo, LedgerEntry, Period } from './types';

/** Cost of using `qty` base units out of a supplier pack. Integer millimes. */
export function lineCost(qty: number, packPrice: number, packSize: number): number {
  if (packSize <= 0 || qty <= 0) return 0;
  return Math.round((packPrice * qty) / packSize);
}

/** Unit cost per g/ml/pc in MAD (display only). */
export function unitCostMad(packPrice: number, packSize: number): number {
  return packSize <= 0 ? 0 : packPrice / 1000 / packSize;
}

export function orderFinancials(o: Pick<Order, 'subtotal' | 'packCost' | 'clientFee' | 'courierCost' | 'discount'>) {
  const clientPays = Math.max(0, o.subtotal + o.clientFee - o.discount);
  const costs = o.packCost + o.courierCost;
  return { clientPays, costs, net: clientPays - costs };
}

export function maxBuildable(items: { stock: number; need: number }[]): number {
  let min = Infinity;
  for (const { stock, need } of items) {
    if (need <= 0) continue;
    min = Math.min(min, Math.floor(Math.max(0, stock) / need));
  }
  return min === Infinity ? 0 : min;
}

export function marginPercent(sell: number, cost: number): number {
  if (sell <= 0) return 0;
  return Math.round(((sell - cost) * 1000) / sell) / 10;
}

export interface LeftoverRow {
  component: Component;
  used: number;
  packsOpened: number;
  leftoverInPack: number;
  remaining: number;
  cost: number;
  shortage: boolean;
}

export function leftoverRow(c: Component, perUnit: number, n: number): LeftoverRow {
  const used = perUnit * n;
  const size = Math.max(1, c.packSize);
  const packsOpened = used === 0 ? 0 : Math.ceil(used / size);
  return {
    component: c,
    used,
    packsOpened,
    leftoverInPack: packsOpened * size - used,
    remaining: c.qty - used,
    cost: lineCost(used, c.packPrice, size),
    shortage: c.qty - used < 0,
  };
}

export function productUnitCost(p: Product, comps: Map<number, Component>): number {
  let sum = p.overhead;
  for (const l of p.lines) {
    const c = comps.get(l.componentId);
    if (c) sum += lineCost(l.qtyPerPack, c.packPrice, c.packSize);
  }
  return sum;
}

export function limitingComponent(p: Product, comps: Map<number, Component>): Component | null {
  let best: Component | null = null;
  let bestN = Infinity;
  for (const l of p.lines) {
    const c = comps.get(l.componentId);
    if (!c || l.qtyPerPack <= 0) continue;
    const n = Math.floor(Math.max(0, c.qty) / l.qtyPerPack);
    if (n < bestN) { bestN = n; best = c; }
  }
  return best;
}

export function productMaxBuildable(p: Product, comps: Map<number, Component>): number {
  return maxBuildable(
    p.lines.flatMap((l) => {
      const c = comps.get(l.componentId);
      return c ? [{ stock: c.qty, need: l.qtyPerPack }] : [];
    }),
  );
}

/** Component requirements for ONE promo (all included packs + bonus items). */
export function promoRequirements(promo: Promo, products: Map<number, Product>): Map<number, number> {
  const req = new Map<number, number>();
  const add = (id: number, q: number) => req.set(id, (req.get(id) ?? 0) + q);
  for (const pp of promo.products) {
    const p = products.get(pp.productId);
    if (p) for (const l of p.lines) add(l.componentId, l.qtyPerPack * pp.qty);
  }
  for (const b of promo.bonus) add(b.componentId, b.qty);
  return req;
}

export function promoRegularValue(promo: Promo, products: Map<number, Product>): number {
  if (promo.regularOverride != null) return promo.regularOverride;
  return promo.products.reduce((s, pp) => s + (products.get(pp.productId)?.sellPrice ?? 0) * pp.qty, 0);
}

export function promoTotalCost(promo: Promo, products: Map<number, Product>, comps: Map<number, Component>): number {
  let cost = 0;
  for (const pp of promo.products) {
    const p = products.get(pp.productId);
    if (p) cost += productUnitCost(p, comps) * pp.qty;
  }
  for (const b of promo.bonus) {
    const c = comps.get(b.componentId);
    if (c) cost += lineCost(b.qty, c.packPrice, c.packSize);
  }
  return cost;
}

export function periodStart(period: Period, now = Date.now()): number {
  if (period === 'all') return 0;
  if (period === 'today') {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  return now - (period === '7d' ? 7 : 30) * 86_400_000;
}

export interface LedgerRow {
  key: string;
  kind: 'ORDER' | 'MANUAL_INCOME' | 'MANUAL_EXPENSE';
  sourceId: number;
  title: string;
  createdAt: number;
  paid: boolean;
  revenue: number;
  cost: number;
  net: number;
}

export function buildLedger(orders: Order[], entries: LedgerEntry[], period: Period): LedgerRow[] {
  const from = periodStart(period);
  const rows: LedgerRow[] = [];
  for (const o of orders) {
    if (o.createdAt < from) continue;
    const f = orderFinancials(o);
    rows.push({
      key: `o${o.id}`, kind: 'ORDER', sourceId: o.id, title: `${o.code} · ${o.customerName}`,
      createdAt: o.createdAt, paid: o.paid, revenue: f.clientPays, cost: f.costs, net: f.net,
    });
  }
  for (const e of entries) {
    if (e.createdAt < from) continue;
    rows.push({
      key: `e${e.id}`, kind: e.kind, sourceId: e.id, title: e.title, createdAt: e.createdAt,
      paid: e.paid, revenue: e.revenue, cost: e.cost, net: e.revenue - e.cost,
    });
  }
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export function ledgerTotals(rows: LedgerRow[]) {
  let collected = 0, pending = 0, revenue = 0, costs = 0;
  for (const r of rows) {
    revenue += r.revenue;
    costs += r.cost;
    if (r.paid) collected += r.net; else pending += r.net;
  }
  return { collected, pending, revenue, costs };
}

/** Net profit per day for the last `days` days (oldest → newest); label = weekday index. */
export function dailyNet(rows: LedgerRow[], days = 7, now = Date.now()) {
  const out: { label: number; net: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now - i * 86_400_000);
    d.setHours(0, 0, 0, 0);
    const start = d.getTime();
    const end = start + 86_400_000;
    out.push({
      label: d.getDay(),
      net: rows.filter((r) => r.createdAt >= start && r.createdAt < end).reduce((s, r) => s + r.net, 0),
    });
  }
  return out;
}
