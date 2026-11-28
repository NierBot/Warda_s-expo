/** SQLite schema. Versioned through PRAGMA user_version so future migrations just append. */
export const SCHEMA_VERSION = 1;

export const MIGRATIONS: Record<number, string> = {
  1: `
  CREATE TABLE components (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL,
    packSize INTEGER NOT NULL,
    packPrice INTEGER NOT NULL,
    quantityOnHand INTEGER NOT NULL,
    manualAlertThreshold INTEGER,
    createdAt INTEGER NOT NULL
  );
  CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    netWeightG INTEGER NOT NULL DEFAULT 0,
    sellPrice INTEGER NOT NULL,
    overhead INTEGER NOT NULL DEFAULT 0,
    createdAt INTEGER NOT NULL
  );
  CREATE TABLE formula_ingredients (
    productId INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    componentId INTEGER NOT NULL REFERENCES components(id) ON DELETE CASCADE,
    quantityPerPack INTEGER NOT NULL,
    PRIMARY KEY (productId, componentId)
  );
  CREATE INDEX idx_formula_component ON formula_ingredients(componentId);
  CREATE TABLE promo_packs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    promoPrice INTEGER NOT NULL,
    regularOverride INTEGER,
    createdAt INTEGER NOT NULL
  );
  CREATE TABLE promo_pack_products (
    promoId INTEGER NOT NULL REFERENCES promo_packs(id) ON DELETE CASCADE,
    productId INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL,
    PRIMARY KEY (promoId, productId)
  );
  CREATE TABLE promo_pack_bonus_components (
    promoId INTEGER NOT NULL REFERENCES promo_packs(id) ON DELETE CASCADE,
    componentId INTEGER NOT NULL REFERENCES components(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL,
    PRIMARY KEY (promoId, componentId)
  );
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orderCode TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    customerName TEXT NOT NULL,
    instagramHandle TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    cityAddress TEXT NOT NULL DEFAULT '',
    itemsSummary TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    subtotal INTEGER NOT NULL,
    packCostSnapshot INTEGER NOT NULL,
    clientFee INTEGER NOT NULL DEFAULT 0,
    courierCost INTEGER NOT NULL DEFAULT 0,
    discount INTEGER NOT NULL DEFAULT 0,
    isBaking INTEGER NOT NULL DEFAULT 0,
    isPacked INTEGER NOT NULL DEFAULT 0,
    isDelivered INTEGER NOT NULL DEFAULT 0,
    isPaid INTEGER NOT NULL DEFAULT 0,
    stockDeducted INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE order_line_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orderId INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    productId INTEGER,
    promoId INTEGER,
    label TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unitSellSnapshot INTEGER NOT NULL,
    unitCostSnapshot INTEGER NOT NULL
  );
  CREATE INDEX idx_lines_order ON order_line_items(orderId);
  CREATE TABLE stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    componentId INTEGER NOT NULL REFERENCES components(id) ON DELETE CASCADE,
    componentNameSnapshot TEXT NOT NULL,
    unitSnapshot TEXT NOT NULL,
    orderId INTEGER,
    deltaQty INTEGER NOT NULL,
    balanceAfter INTEGER NOT NULL,
    reason TEXT NOT NULL,
    createdAt INTEGER NOT NULL
  );
  CREATE INDEX idx_mov_component ON stock_movements(componentId);
  CREATE INDEX idx_mov_order ON stock_movements(orderId);
  CREATE TABLE ledger_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    revenue INTEGER NOT NULL,
    cost INTEGER NOT NULL,
    paid INTEGER NOT NULL DEFAULT 1,
    createdAt INTEGER NOT NULL
  );
  CREATE TABLE app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    languageCode TEXT NOT NULL DEFAULT 'en',
    isDarkTheme INTEGER NOT NULL DEFAULT 0,
    sampleDataSeeded INTEGER NOT NULL DEFAULT 0,
    nextOrderNumber INTEGER NOT NULL DEFAULT 101
  );
  INSERT INTO app_settings (id) VALUES (1);
  `,
};

/** Order matters for FK-safe import (parents first). */
export const TABLES = [
  'app_settings', 'components', 'products', 'formula_ingredients', 'promo_packs',
  'promo_pack_products', 'promo_pack_bonus_components', 'orders', 'order_line_items',
  'stock_movements', 'ledger_entries',
] as const;
