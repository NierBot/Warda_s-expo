export type Lang = 'en' | 'fr' | 'ar';
export type Category = 'Ingredient' | 'Packaging' | 'Other';
/** Base units stored in the DB. kg and L are input/display conveniences only. */
export type BaseUnit = 'g' | 'ml' | 'pcs';
export type InputUnit = 'g' | 'kg' | 'ml' | 'L' | 'pcs';
export type Stage = 'baking' | 'packed' | 'delivered' | 'paid';
export type OrderFilter = 'all' | 'progress' | 'baking' | 'unpaid' | 'completed';
export type StockFilter = 'all' | 'low' | 'Ingredient' | 'Packaging' | 'Other';
export type Period = 'today' | '7d' | '30d' | 'all';
export type MovementReason =
  | 'PURCHASE_PACK' | 'MANUAL_ADJUST' | 'SET_EXACT' | 'ORDER_DEDUCT' | 'ORDER_RESTORE' | 'INITIAL_SEED';

/** All money values are integer millimes (1 MAD = 1000 millimes). */
export interface Component {
  id: number;
  name: string;
  category: Category;
  unit: BaseUnit;
  packSize: number;
  packPrice: number;
  qty: number;
  alertThreshold: number | null;
}

export interface FormulaLine { componentId: number; qtyPerPack: number }

export interface Product {
  id: number;
  name: string;
  netWeightG: number;
  sellPrice: number;
  overhead: number;
  lines: FormulaLine[];
}

export interface Promo {
  id: number;
  title: string;
  description: string;
  promoPrice: number;
  regularOverride: number | null;
  products: { productId: number; qty: number }[];
  bonus: { componentId: number; qty: number }[];
}

export interface OrderLine {
  id?: number;
  productId: number | null;
  promoId: number | null;
  label: string;
  qty: number;
  unitSell: number;
  unitCost: number;
}

export interface Order {
  id: number;
  code: string;
  createdAt: number;
  customerName: string;
  handle: string;
  phone: string;
  city: string;
  itemsSummary: string;
  notes: string;
  subtotal: number;
  packCost: number;
  clientFee: number;
  courierCost: number;
  discount: number;
  baking: boolean;
  packed: boolean;
  delivered: boolean;
  paid: boolean;
  stockDeducted: boolean;
  lines: OrderLine[];
}

export interface LedgerEntry {
  id: number;
  kind: 'MANUAL_INCOME' | 'MANUAL_EXPENSE';
  title: string;
  revenue: number;
  cost: number;
  paid: boolean;
  createdAt: number;
}

export interface StockMovement {
  id: number;
  componentId: number;
  name: string;
  unit: BaseUnit;
  orderId: number | null;
  delta: number;
  balanceAfter: number;
  reason: MovementReason;
  createdAt: number;
}

export interface Settings {
  lang: Lang;
  dark: boolean;
  sampleSeeded: boolean;
  nextOrderNumber: number;
}

export interface Shortage { name: string; unit: BaseUnit; needed: number; available: number }
export type StockResult =
  | { ok: true }
  | { ok: false; error: string; shortages?: Shortage[] };
