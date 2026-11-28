import { getDb, inTx, type Q } from './database';
import { TABLES } from './schema';
import { seedSample } from './sample';
import type {
  Category, Component, LedgerEntry, Lang, MovementReason, Order, OrderLine, Product, Promo,
  Settings, Shortage, Stage, StockMovement, StockResult, BaseUnit,
} from '../domain/types';

/* ───────────────────────── Read model ───────────────────────── */

export interface Snapshot {
  settings: Settings;
  components: Component[];
  products: Product[];
  promos: Promo[];
  orders: Order[];
  ledger: LedgerEntry[];
}

const b = (v: number) => v === 1;

export async function loadAll(): Promise<Snapshot> {
  const db = await getDb();
  const [s, comps, prods, ings, promos, pp, pb, orders, lines, ledger] = await Promise.all([
    db.getFirstAsync<any>('SELECT * FROM app_settings WHERE id = 1'),
    db.getAllAsync<any>('SELECT * FROM components ORDER BY name COLLATE NOCASE'),
    db.getAllAsync<any>('SELECT * FROM products ORDER BY createdAt, id'),
    db.getAllAsync<any>('SELECT * FROM formula_ingredients'),
    db.getAllAsync<any>('SELECT * FROM promo_packs ORDER BY createdAt, id'),
    db.getAllAsync<any>('SELECT * FROM promo_pack_products'),
    db.getAllAsync<any>('SELECT * FROM promo_pack_bonus_components'),
    db.getAllAsync<any>('SELECT * FROM orders ORDER BY createdAt DESC, id DESC'),
    db.getAllAsync<any>('SELECT * FROM order_line_items ORDER BY id'),
    db.getAllAsync<any>('SELECT * FROM ledger_entries ORDER BY createdAt DESC, id DESC'),
  ]);

  const settings: Settings = {
    lang: (['en', 'fr', 'ar'].includes(s?.languageCode) ? s.languageCode : 'en') as Lang,
    dark: b(s?.isDarkTheme ?? 0),
    sampleSeeded: b(s?.sampleDataSeeded ?? 0),
    nextOrderNumber: s?.nextOrderNumber ?? 101,
  };

  return {
    settings,
    components: comps.map((r) => ({
      id: r.id, name: r.name, category: r.category as Category, unit: r.unit as BaseUnit,
      packSize: r.packSize, packPrice: r.packPrice, qty: r.quantityOnHand,
      alertThreshold: r.manualAlertThreshold,
    })),
    products: prods.map((r) => ({
      id: r.id, name: r.name, netWeightG: r.netWeightG, sellPrice: r.sellPrice, overhead: r.overhead,
      lines: ings.filter((i) => i.productId === r.id).map((i) => ({ componentId: i.componentId, qtyPerPack: i.quantityPerPack })),
    })),
    promos: promos.map((r) => ({
      id: r.id, title: r.title, description: r.description, promoPrice: r.promoPrice,
      regularOverride: r.regularOverride,
      products: pp.filter((x) => x.promoId === r.id).map((x) => ({ productId: x.productId, qty: x.quantity })),
      bonus: pb.filter((x) => x.promoId === r.id).map((x) => ({ componentId: x.componentId, qty: x.quantity })),
    })),
    orders: orders.map((r) => ({
      id: r.id, code: r.orderCode, createdAt: r.createdAt, customerName: r.customerName,
      handle: r.instagramHandle, phone: r.phone, city: r.cityAddress, itemsSummary: r.itemsSummary,
      notes: r.notes, subtotal: r.subtotal, packCost: r.packCostSnapshot, clientFee: r.clientFee,
      courierCost: r.courierCost, discount: r.discount, baking: b(r.isBaking), packed: b(r.isPacked),
      delivered: b(r.isDelivered), paid: b(r.isPaid), stockDeducted: b(r.stockDeducted),
      lines: lines.filter((l) => l.orderId === r.id).map((l): OrderLine => ({
        id: l.id, productId: l.productId, promoId: l.promoId, label: l.label, qty: l.quantity,
        unitSell: l.unitSellSnapshot, unitCost: l.unitCostSnapshot,
      })),
    })),
    ledger: ledger.map((r) => ({
      id: r.id, kind: r.kind, title: r.title, revenue: r.revenue, cost: r.cost, paid: b(r.paid), createdAt: r.createdAt,
    })),
  };
}

/* ───────────────────────── Settings ───────────────────────── */

export async function setLang(lang: Lang) {
  const db = await getDb();
  await db.runAsync('UPDATE app_settings SET languageCode = ? WHERE id = 1', lang);
}

export async function setDark(dark: boolean) {
  const db = await getDb();
  await db.runAsync('UPDATE app_settings SET isDarkTheme = ? WHERE id = 1', dark ? 1 : 0);
}

/* ───────────────────────── Orders ───────────────────────── */

export interface OrderInput {
  id?: number;
  customerName: string;
  handle: string;
  phone: string;
  city: string;
  notes: string;
  clientFee: number;
  courierCost: number;
  discount: number;
  lines: OrderLine[];
  stages: Record<Stage, boolean>;
}

function summarize(lines: OrderLine[]) {
  return lines.filter((l) => l.qty > 0).map((l) => `${l.qty}× ${l.label}`).join(', ');
}

function linesSignature(lines: { productId: number | null; promoId: number | null; qty: number }[]) {
  return lines.map((l) => `${l.productId ?? ''}:${l.promoId ?? ''}:${l.qty}`).sort().join('|');
}

async function insertLines(tx: Q, orderId: number, lines: OrderLine[]) {
  for (const l of lines) {
    if (l.qty <= 0) continue;
    await tx.runAsync(
      `INSERT INTO order_line_items (orderId, productId, promoId, label, quantity, unitSellSnapshot, unitCostSnapshot)
       VALUES (?,?,?,?,?,?,?)`,
      orderId, l.productId, l.promoId, l.label, l.qty, l.unitSell, l.unitCost,
    );
  }
}

async function insertOrderTx(tx: Q, input: OrderInput, createdAt: number, code: string): Promise<number> {
  const lines = input.lines.filter((l) => l.qty > 0);
  const subtotal = lines.reduce((s, l) => s + l.unitSell * l.qty, 0);
  const packCost = lines.reduce((s, l) => s + l.unitCost * l.qty, 0);
  const r = await tx.runAsync(
    `INSERT INTO orders (orderCode, createdAt, customerName, instagramHandle, phone, cityAddress, itemsSummary, notes,
       subtotal, packCostSnapshot, clientFee, courierCost, discount, isBaking, isPacked, isDelivered, isPaid, stockDeducted)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
    code, createdAt, input.customerName.trim(), input.handle.trim(), input.phone.trim(), input.city.trim(),
    summarize(lines), input.notes.trim(), subtotal, packCost, input.clientFee, input.courierCost, input.discount,
    input.stages.baking ? 1 : 0, input.stages.packed ? 1 : 0, input.stages.delivered ? 1 : 0, input.stages.paid ? 1 : 0,
  );
  await insertLines(tx, r.lastInsertRowId, lines);
  return r.lastInsertRowId;
}

/**
 * Create or update an order. If the order's stock was already deducted and its items changed,
 * the old deduction is reverted and re-applied for the new items inside the same transaction,
 * so inventory can never drift from what the order contains.
 */
export async function saveOrder(input: OrderInput): Promise<{ resync: 'none' | 'ok' | 'failed' }> {
  return inTx(async (tx) => {
    const lines = input.lines.filter((l) => l.qty > 0);
    if (input.id == null) {
      const s = await tx.getFirstAsync<{ nextOrderNumber: number }>('SELECT nextOrderNumber FROM app_settings WHERE id = 1');
      const n = s?.nextOrderNumber ?? 101;
      await insertOrderTx(tx, input, Date.now(), `#W-${n}`);
      await tx.runAsync('UPDATE app_settings SET nextOrderNumber = ? WHERE id = 1', n + 1);
      return { resync: 'none' as const };
    }

    const existing = await tx.getFirstAsync<any>('SELECT * FROM orders WHERE id = ?', input.id);
    if (!existing) return { resync: 'none' as const };
    const oldLines = await tx.getAllAsync<any>('SELECT * FROM order_line_items WHERE orderId = ?', input.id);
    const changed =
      linesSignature(oldLines.map((l) => ({ productId: l.productId, promoId: l.promoId, qty: l.quantity }))) !==
      linesSignature(lines);

    let wasDeducted = existing.stockDeducted === 1;
    if (wasDeducted && changed) {
      await restoreTx(tx, input.id);
    }

    const subtotal = lines.reduce((s, l) => s + l.unitSell * l.qty, 0);
    const packCost = lines.reduce((s, l) => s + l.unitCost * l.qty, 0);
    await tx.runAsync(
      `UPDATE orders SET customerName=?, instagramHandle=?, phone=?, cityAddress=?, itemsSummary=?, notes=?,
         subtotal=?, packCostSnapshot=?, clientFee=?, courierCost=?, discount=?,
         isBaking=?, isPacked=?, isDelivered=?, isPaid=? WHERE id=?`,
      input.customerName.trim(), input.handle.trim(), input.phone.trim(), input.city.trim(), summarize(lines),
      input.notes.trim(), subtotal, packCost, input.clientFee, input.courierCost, input.discount,
      input.stages.baking ? 1 : 0, input.stages.packed ? 1 : 0, input.stages.delivered ? 1 : 0, input.stages.paid ? 1 : 0,
      input.id,
    );
    await tx.runAsync('DELETE FROM order_line_items WHERE orderId = ?', input.id);
    await insertLines(tx, input.id, lines);

    if (wasDeducted && changed) {
      const res = await deductTx(tx, input.id, false);
      return { resync: res.ok ? ('ok' as const) : ('failed' as const) };
    }
    return { resync: 'none' as const };
  });
}

const STAGE_COL: Record<Stage, string> = { baking: 'isBaking', packed: 'isPacked', delivered: 'isDelivered', paid: 'isPaid' };

export async function toggleStage(orderId: number, stage: Stage) {
  const col = STAGE_COL[stage]; // whitelisted column name
  await inTx((tx) => tx.runAsync(`UPDATE orders SET ${col} = 1 - ${col} WHERE id = ?`, orderId));
}

export async function deleteOrder(orderId: number) {
  await inTx(async (tx) => {
    // Stock movement history is intentionally kept for auditing.
    await tx.runAsync('DELETE FROM orders WHERE id = ?', orderId);
  });
}

/* ───────────────────────── Stock deduct / restore ───────────────────────── */

async function requiredForOrder(tx: Q, orderId: number): Promise<Map<number, number>> {
  const need = new Map<number, number>();
  const add = (id: number, q: number) => need.set(id, (need.get(id) ?? 0) + q);
  const lines = await tx.getAllAsync<any>('SELECT * FROM order_line_items WHERE orderId = ?', orderId);
  for (const l of lines) {
    if (l.quantity <= 0) continue;
    if (l.productId != null) {
      const ings = await tx.getAllAsync<any>('SELECT * FROM formula_ingredients WHERE productId = ?', l.productId);
      for (const i of ings) add(i.componentId, i.quantityPerPack * l.quantity);
    } else if (l.promoId != null) {
      const pps = await tx.getAllAsync<any>('SELECT * FROM promo_pack_products WHERE promoId = ?', l.promoId);
      for (const pp of pps) {
        const ings = await tx.getAllAsync<any>('SELECT * FROM formula_ingredients WHERE productId = ?', pp.productId);
        for (const i of ings) add(i.componentId, i.quantityPerPack * pp.quantity * l.quantity);
      }
      const bonus = await tx.getAllAsync<any>('SELECT * FROM promo_pack_bonus_components WHERE promoId = ?', l.promoId);
      for (const bc of bonus) add(bc.componentId, bc.quantity * l.quantity);
    }
  }
  return need;
}

async function logMovement(
  tx: Q, c: { id: number; name: string; unit: string }, orderId: number | null,
  delta: number, balance: number, reason: MovementReason, at = Date.now(),
) {
  await tx.runAsync(
    `INSERT INTO stock_movements (componentId, componentNameSnapshot, unitSnapshot, orderId, deltaQty, balanceAfter, reason, createdAt)
     VALUES (?,?,?,?,?,?,?,?)`,
    c.id, c.name, c.unit, orderId, delta, balance, reason, at,
  );
}

async function deductTx(tx: Q, orderId: number, allowNegative: boolean): Promise<StockResult> {
  const order = await tx.getFirstAsync<any>('SELECT * FROM orders WHERE id = ?', orderId);
  if (!order) return { ok: false, error: 'Order not found' };
  if (order.stockDeducted === 1) return { ok: true }; // idempotent guard: never double-deduct

  const need = await requiredForOrder(tx, orderId);
  const comps = new Map((await tx.getAllAsync<any>('SELECT * FROM components')).map((c) => [c.id as number, c]));
  const shortages: Shortage[] = [];
  for (const [id, q] of need) {
    const c = comps.get(id);
    if (c && c.quantityOnHand < q) shortages.push({ name: c.name, unit: c.unit, needed: q, available: c.quantityOnHand });
  }
  if (shortages.length && !allowNegative) return { ok: false, error: 'INSUFFICIENT', shortages };

  const now = Date.now();
  for (const [id, q] of need) {
    const c = comps.get(id);
    if (!c || q <= 0) continue;
    const newQty = Math.max(0, c.quantityOnHand - q);
    await tx.runAsync('UPDATE components SET quantityOnHand = ? WHERE id = ?', newQty, id);
    await logMovement(tx, { id, name: c.name, unit: c.unit }, orderId, newQty - c.quantityOnHand, newQty, 'ORDER_DEDUCT', now);
  }
  await tx.runAsync('UPDATE orders SET stockDeducted = 1 WHERE id = ?', orderId);
  return { ok: true };
}

/** Restores exactly what was net-deducted for this order (sum of its movements). */
async function restoreTx(tx: Q, orderId: number): Promise<StockResult> {
  const order = await tx.getFirstAsync<any>('SELECT * FROM orders WHERE id = ?', orderId);
  if (!order) return { ok: false, error: 'Order not found' };
  if (order.stockDeducted !== 1) return { ok: true }; // idempotent guard

  const moves = await tx.getAllAsync<any>('SELECT componentId, deltaQty FROM stock_movements WHERE orderId = ?', orderId);
  const net = new Map<number, number>();
  for (const m of moves) net.set(m.componentId, (net.get(m.componentId) ?? 0) + m.deltaQty);

  const now = Date.now();
  for (const [id, delta] of net) {
    if (delta >= 0) continue;
    const c = await tx.getFirstAsync<any>('SELECT * FROM components WHERE id = ?', id);
    if (!c) continue;
    const newQty = c.quantityOnHand - delta;
    await tx.runAsync('UPDATE components SET quantityOnHand = ? WHERE id = ?', newQty, id);
    await logMovement(tx, { id, name: c.name, unit: c.unit }, orderId, -delta, newQty, 'ORDER_RESTORE', now);
  }
  await tx.runAsync('UPDATE orders SET stockDeducted = 0 WHERE id = ?', orderId);
  return { ok: true };
}

export const deductStock = (orderId: number, allowNegative = false) => inTx((tx) => deductTx(tx, orderId, allowNegative));
export const restoreStock = (orderId: number) => inTx((tx) => restoreTx(tx, orderId));

/* ───────────────────────── Components ───────────────────────── */

export interface ComponentInput {
  id?: number;
  name: string;
  category: Category;
  unit: BaseUnit;
  packSize: number;
  packPrice: number;
  qty: number;
  alertThreshold: number | null;
}

export async function saveComponent(c: ComponentInput) {
  await inTx(async (tx) => {
    if (c.id == null) {
      const r = await tx.runAsync(
        `INSERT INTO components (name, category, unit, packSize, packPrice, quantityOnHand, manualAlertThreshold, createdAt)
         VALUES (?,?,?,?,?,?,?,?)`,
        c.name.trim(), c.category, c.unit, c.packSize, c.packPrice, c.qty, c.alertThreshold, Date.now(),
      );
      if (c.qty > 0) await logMovement(tx, { id: r.lastInsertRowId, name: c.name.trim(), unit: c.unit }, null, c.qty, c.qty, 'INITIAL_SEED');
    } else {
      const old = await tx.getFirstAsync<any>('SELECT * FROM components WHERE id = ?', c.id);
      await tx.runAsync(
        `UPDATE components SET name=?, category=?, unit=?, packSize=?, packPrice=?, quantityOnHand=?, manualAlertThreshold=? WHERE id=?`,
        c.name.trim(), c.category, c.unit, c.packSize, c.packPrice, c.qty, c.alertThreshold, c.id,
      );
      if (old && old.quantityOnHand !== c.qty) {
        await logMovement(tx, { id: c.id, name: c.name.trim(), unit: c.unit }, null, c.qty - old.quantityOnHand, c.qty, 'MANUAL_ADJUST');
      }
    }
  });
}

export type AdjustMode = 'PLUS_PACK' | 'DELTA' | 'SET_EXACT';

export async function adjustStock(componentId: number, mode: AdjustMode, value: number) {
  await inTx(async (tx) => {
    const c = await tx.getFirstAsync<any>('SELECT * FROM components WHERE id = ?', componentId);
    if (!c) return;
    const next =
      mode === 'PLUS_PACK' ? c.quantityOnHand + c.packSize
      : mode === 'DELTA' ? Math.max(0, c.quantityOnHand + value)
      : Math.max(0, value);
    const delta = next - c.quantityOnHand;
    await tx.runAsync('UPDATE components SET quantityOnHand = ? WHERE id = ?', next, componentId);
    if (delta !== 0) {
      const reason: MovementReason = mode === 'PLUS_PACK' ? 'PURCHASE_PACK' : mode === 'DELTA' ? 'MANUAL_ADJUST' : 'SET_EXACT';
      await logMovement(tx, c, null, delta, next, reason);
    }
  });
}

export async function deleteComponent(id: number) {
  await inTx((tx) => tx.runAsync('DELETE FROM components WHERE id = ?', id));
}

export async function listMovements(limit = 200): Promise<StockMovement[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<any>('SELECT * FROM stock_movements ORDER BY createdAt DESC, id DESC LIMIT ?', limit);
  return rows.map((r) => ({
    id: r.id, componentId: r.componentId, name: r.componentNameSnapshot, unit: r.unitSnapshot, orderId: r.orderId,
    delta: r.deltaQty, balanceAfter: r.balanceAfter, reason: r.reason, createdAt: r.createdAt,
  }));
}

/* ───────────────────────── Pack formulas ───────────────────────── */

export interface ProductInput {
  id?: number;
  name: string;
  netWeightG: number;
  sellPrice: number;
  overhead: number;
  lines: { componentId: number; qtyPerPack: number }[];
}

export async function saveProduct(p: ProductInput): Promise<number> {
  return inTx(async (tx) => {
    let id = p.id;
    if (id == null) {
      const r = await tx.runAsync(
        'INSERT INTO products (name, netWeightG, sellPrice, overhead, createdAt) VALUES (?,?,?,?,?)',
        p.name.trim(), p.netWeightG, p.sellPrice, p.overhead, Date.now(),
      );
      id = r.lastInsertRowId;
    } else {
      await tx.runAsync('UPDATE products SET name=?, netWeightG=?, sellPrice=?, overhead=? WHERE id=?',
        p.name.trim(), p.netWeightG, p.sellPrice, p.overhead, id);
      await tx.runAsync('DELETE FROM formula_ingredients WHERE productId = ?', id);
    }
    for (const l of p.lines) {
      await tx.runAsync('INSERT OR REPLACE INTO formula_ingredients (productId, componentId, quantityPerPack) VALUES (?,?,?)',
        id, l.componentId, l.qtyPerPack);
    }
    return id;
  });
}

export async function deleteProduct(id: number) {
  await inTx((tx) => tx.runAsync('DELETE FROM products WHERE id = ?', id));
}

/* ───────────────────────── Promo packs ───────────────────────── */

export interface PromoInput {
  id?: number;
  title: string;
  description: string;
  promoPrice: number;
  regularOverride: number | null;
  products: { productId: number; qty: number }[];
  bonus: { componentId: number; qty: number }[];
}

export async function savePromo(p: PromoInput) {
  await inTx(async (tx) => {
    let id = p.id;
    if (id == null) {
      const r = await tx.runAsync(
        'INSERT INTO promo_packs (title, description, promoPrice, regularOverride, createdAt) VALUES (?,?,?,?,?)',
        p.title.trim(), p.description.trim(), p.promoPrice, p.regularOverride, Date.now(),
      );
      id = r.lastInsertRowId;
    } else {
      await tx.runAsync('UPDATE promo_packs SET title=?, description=?, promoPrice=?, regularOverride=? WHERE id=?',
        p.title.trim(), p.description.trim(), p.promoPrice, p.regularOverride, id);
      await tx.runAsync('DELETE FROM promo_pack_products WHERE promoId = ?', id);
      await tx.runAsync('DELETE FROM promo_pack_bonus_components WHERE promoId = ?', id);
    }
    for (const x of p.products) {
      await tx.runAsync('INSERT OR REPLACE INTO promo_pack_products (promoId, productId, quantity) VALUES (?,?,?)', id, x.productId, x.qty);
    }
    for (const x of p.bonus) {
      await tx.runAsync('INSERT OR REPLACE INTO promo_pack_bonus_components (promoId, componentId, quantity) VALUES (?,?,?)', id, x.componentId, x.qty);
    }
  });
}

export async function deletePromo(id: number) {
  await inTx((tx) => tx.runAsync('DELETE FROM promo_packs WHERE id = ?', id));
}

/* ───────────────────────── Ledger ───────────────────────── */

export interface LedgerInput {
  id?: number;
  kind: 'MANUAL_INCOME' | 'MANUAL_EXPENSE';
  title: string;
  amount: number;
}

export async function saveLedgerEntry(e: LedgerInput) {
  const revenue = e.kind === 'MANUAL_INCOME' ? e.amount : 0;
  const cost = e.kind === 'MANUAL_EXPENSE' ? e.amount : 0;
  await inTx(async (tx) => {
    if (e.id == null) {
      await tx.runAsync('INSERT INTO ledger_entries (kind, title, revenue, cost, paid, createdAt) VALUES (?,?,?,?,1,?)',
        e.kind, e.title.trim(), revenue, cost, Date.now());
    } else {
      await tx.runAsync('UPDATE ledger_entries SET kind=?, title=?, revenue=?, cost=? WHERE id=?',
        e.kind, e.title.trim(), revenue, cost, e.id);
    }
  });
}

export async function deleteLedgerEntry(id: number) {
  await inTx((tx) => tx.runAsync('DELETE FROM ledger_entries WHERE id = ?', id));
}

/* ───────────────────────── Sample data / reset ───────────────────────── */

async function clearTablesTx(tx: Q) {
  for (const t of [...TABLES].reverse()) {
    if (t !== 'app_settings') await tx.runAsync(`DELETE FROM ${t}`);
  }
  await tx.runAsync("DELETE FROM sqlite_sequence WHERE name != 'app_settings'");
}

/** Remove all business data from the device. Settings (language/theme) are kept. */
export async function clearAllData() {
  await inTx(async (tx) => {
    await clearTablesTx(tx);
    await tx.runAsync('UPDATE app_settings SET sampleDataSeeded = 1, nextOrderNumber = 101 WHERE id = 1');
  });
}

export async function loadSampleData() {
  await inTx(async (tx) => {
    await clearTablesTx(tx);
    await seedTx(tx);
  });
}

/** First launch only: fill an empty database with sample data for the UI preview. */
export async function ensureInitialSample() {
  await inTx(async (tx) => {
    const s = await tx.getFirstAsync<any>('SELECT sampleDataSeeded FROM app_settings WHERE id = 1');
    if (s?.sampleDataSeeded === 1) return;
    await seedTx(tx);
  });
}

async function seedTx(tx: Q) {
  await seedSample(tx, { insertOrderTx, deductTx, logMovement });
  await tx.runAsync('UPDATE app_settings SET sampleDataSeeded = 1 WHERE id = 1');
}

export type SeedHelpers = {
  insertOrderTx: typeof insertOrderTx;
  deductTx: typeof deductTx;
  logMovement: typeof logMovement;
};

/* ───────────────────────── Export / import (JSON backup) ───────────────────────── */

export const BACKUP_FORMAT = 'granola-backup';

export async function exportAll(): Promise<string> {
  const db = await getDb();
  const tables: Record<string, any[]> = {};
  for (const t of TABLES) tables[t] = await db.getAllAsync<any>(`SELECT * FROM ${t}`);
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, exportedAt: Date.now(), tables });
}

export async function importAll(json: string) {
  const data = JSON.parse(json);
  if (data?.format !== BACKUP_FORMAT || typeof data.tables !== 'object') throw new Error('Not a Granola backup');
  await inTx(async (tx) => {
    for (const t of [...TABLES].reverse()) await tx.runAsync(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      const rows: any[] = data.tables[t] ?? [];
      if (!rows.length) continue;
      const info = await tx.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`);
      const allowed = new Set(info.map((c) => c.name)); // column names come from the schema, never from the file
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => allowed.has(c));
        await tx.runAsync(
          `INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
          ...cols.map((c) => row[c]),
        );
      }
    }
  });
}
