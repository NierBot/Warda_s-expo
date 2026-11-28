import type { Q } from './database';
import type { SeedHelpers } from './repo';
import type { OrderLine } from '../domain/types';
import { lineCost } from '../domain/calc';

const H = 3_600_000;
const D = 86_400_000;
const mad = (n: number) => Math.round(n * 1000);

/**
 * Realistic preview data (first launch only). It is written into SQLite like any other data,
 * so it can be edited or wiped with "Clear All Data" – it is never a permanent data source.
 */
export async function seedSample(tx: Q, h: SeedHelpers) {
  const now = Date.now();

  const comp = async (name: string, category: string, unit: string, packSize: number, price: number, qty: number, alert: number | null, ageDays: number) => {
    const r = await tx.runAsync(
      `INSERT INTO components (name, category, unit, packSize, packPrice, quantityOnHand, manualAlertThreshold, createdAt) VALUES (?,?,?,?,?,?,?,?)`,
      name, category, unit, packSize, mad(price), qty, alert, now - ageDays * D,
    );
    await h.logMovement(tx, { id: r.lastInsertRowId, name, unit }, null, qty, qty, 'INITIAL_SEED', now - ageDays * D);
    return { id: r.lastInsertRowId, packSize, price: mad(price) };
  };

  const oats = await comp('Rolled Oats', 'Ingredient', 'g', 5000, 115, 4200, null, 8);
  const honey = await comp('Wildflower Honey', 'Ingredient', 'g', 1000, 120, 450, 500, 10);
  const almonds = await comp('Toasted Almonds', 'Ingredient', 'g', 1000, 95, 1350, 400, 7);
  const pistachio = await comp('Roasted Pistachio', 'Ingredient', 'g', 500, 130, 380, 200, 6);
  const pouch = await comp('Kraft Zip Pouches 300g', 'Packaging', 'pcs', 50, 110, 14, 20, 9);
  const spoon = await comp('Wooden Tasting Spoons', 'Other', 'pcs', 100, 45, 68, null, 5);
  const giftBox = await comp('Kraft Gift Box + Ribbon', 'Packaging', 'pcs', 25, 125, 18, 5, 4);

  const product = async (name: string, weight: number, sell: number, overhead: number, lines: [{ id: number }, number][]) => {
    const r = await tx.runAsync('INSERT INTO products (name, netWeightG, sellPrice, overhead, createdAt) VALUES (?,?,?,?,?)',
      name, weight, mad(sell), mad(overhead), now - 10 * D);
    for (const [c, q] of lines) {
      await tx.runAsync('INSERT INTO formula_ingredients (productId, componentId, quantityPerPack) VALUES (?,?,?)', r.lastInsertRowId, c.id, q);
    }
    return r.lastInsertRowId;
  };
  const classic = await product('Classic Honey Almond 300g', 300, 75, 3, [[oats, 180], [honey, 70], [almonds, 50], [pouch, 1]]);
  const pistachioRose = await product('Pistachio Rose 300g', 300, 95, 4, [[oats, 170], [honey, 65], [pistachio, 65], [pouch, 1]]);

  const unitCost = (lines: [{ id: number; packSize: number; price: number }, number][], overhead: number) =>
    mad(overhead) + lines.reduce((s, [c, q]) => s + lineCost(q, c.price, c.packSize), 0);
  const classicCost = unitCost([[oats, 180], [honey, 70], [almonds, 50], [pouch, 1]], 3);
  const pistachioCost = unitCost([[oats, 170], [honey, 65], [pistachio, 65], [pouch, 1]], 4);

  const promo = async (title: string, desc: string, price: number, regular: number, prods: [number, number][], bonus: [{ id: number }, number][]) => {
    const r = await tx.runAsync('INSERT INTO promo_packs (title, description, promoPrice, regularOverride, createdAt) VALUES (?,?,?,?,?)',
      title, desc, mad(price), mad(regular), now - 4 * D);
    for (const [pid, q] of prods) await tx.runAsync('INSERT INTO promo_pack_products (promoId, productId, quantity) VALUES (?,?,?)', r.lastInsertRowId, pid, q);
    for (const [c, q] of bonus) await tx.runAsync('INSERT INTO promo_pack_bonus_components (promoId, componentId, quantity) VALUES (?,?,?)', r.lastInsertRowId, c.id, q);
    return r.lastInsertRowId;
  };
  const duo = await promo('Duo Crunch Bundle', 'Weekend breakfast duo with a free wooden tasting spoon', 135, 150, [[classic, 2]], [[spoon, 1]]);
  const duoCost = classicCost * 2 + lineCost(1, spoon.price, spoon.packSize);
  const trio = await promo('Morning Trio Gift Box', 'Classic Honey ×2 + Pistachio Rose in a gift box', 215, 245, [[classic, 2], [pistachioRose, 1]], [[giftBox, 1], [spoon, 1]]);
  const trioCost = classicCost * 2 + pistachioCost + lineCost(1, giftBox.price, giftBox.packSize) + lineCost(1, spoon.price, spoon.packSize);

  const line = (kind: 'p' | 'x', id: number, label: string, qty: number, sell: number, cost: number): OrderLine => ({
    productId: kind === 'p' ? id : null, promoId: kind === 'x' ? id : null, label, qty, unitSell: sell, unitCost: cost,
  });
  const base = { handle: '', phone: '', city: '', notes: '', clientFee: 0, courierCost: 0, discount: 0 };

  const o104 = await h.insertOrderTx(tx, {
    ...base, customerName: 'Salma Benali', handle: '@salma.eats', phone: '06 61 42 18 90', city: 'Casablanca, Maarif',
    notes: 'Deliver after 17:00', clientFee: mad(25), courierCost: mad(25), discount: mad(10),
    stages: { baking: true, packed: true, delivered: false, paid: false },
    lines: [line('p', classic, 'Classic Honey Almond 300g', 2, mad(75), classicCost), line('x', duo, 'Duo Crunch Bundle', 1, mad(135), duoCost)],
  }, now - 2 * H, '#W-104');
  await h.deductTx(tx, o104, true);

  await h.insertOrderTx(tx, {
    ...base, customerName: 'Youssef El Amrani', handle: '@youssef.fit', phone: '06 70 88 12 04', city: 'Rabat, Agdal',
    notes: 'Include wooden spoon gift', clientFee: mad(35), courierCost: mad(35),
    stages: { baking: true, packed: false, delivered: false, paid: false },
    lines: [line('p', pistachioRose, 'Pistachio Rose 300g', 1, mad(95), pistachioCost), line('x', trio, 'Morning Trio Gift Box', 1, mad(215), trioCost)],
  }, now - 4 * H, '#W-103');

  await h.insertOrderTx(tx, {
    ...base, customerName: 'Sara El Amrani', handle: '@saraeats', city: 'Casablanca', notes: 'Please add a gift box',
    clientFee: mad(20), courierCost: mad(25), discount: mad(10),
    stages: { baking: true, packed: true, delivered: true, paid: true },
    lines: [line('p', classic, 'Classic Honey Almond 300g', 2, mad(75), classicCost), line('x', duo, 'Duo Crunch Bundle', 1, mad(135), duoCost)],
  }, now - 1 * D - 3 * H, '#W-102');

  await h.insertOrderTx(tx, {
    ...base, customerName: 'Inès Khalid', handle: '@ines.k', city: 'Meknès', courierCost: mad(15), clientFee: mad(15),
    stages: { baking: false, packed: true, delivered: true, paid: true },
    lines: [line('p', pistachioRose, 'Pistachio Rose 300g', 3, mad(95), pistachioCost)],
  }, now - 3 * D, '#W-101');

  await tx.runAsync('UPDATE app_settings SET nextOrderNumber = 105 WHERE id = 1');

  const entry = (kind: string, title: string, rev: number, cost: number, ago: number) =>
    tx.runAsync('INSERT INTO ledger_entries (kind, title, revenue, cost, paid, createdAt) VALUES (?,?,?,?,1,?)', kind, title, mad(rev), mad(cost), now - ago);
  await entry('MANUAL_EXPENSE', 'Instagram Ads', 0, 200, 5 * H);
  await entry('MANUAL_INCOME', 'Market Stall', 500, 0, 2 * D);
  await entry('MANUAL_EXPENSE', 'Extra supplies (ribbon)', 0, 60, 4 * D);
}
