import { useMemo } from 'react';
import { create } from 'zustand';
import * as repo from '../db/repo';
import { getDb } from '../db/database';
import { makeI18n, type I18n } from '../i18n';
import { darkTheme, lightTheme, type Theme } from '../theme/colors';
import { formatQty } from '../domain/units';
import type { Component, LedgerEntry, Lang, Order, Product, Promo, Settings } from '../domain/types';

interface Toast { id: number; msg: string; kind: 'ok' | 'error' }

interface AppState {
  ready: boolean;
  error: string | null;
  settings: Settings;
  components: Component[];
  products: Product[];
  promos: Promo[];
  orders: Order[];
  ledger: LedgerEntry[];
  toast: Toast | null;
  init(): Promise<void>;
  refresh(): Promise<void>;
  /** Run a mutation, then reload. Errors become a toast instead of crashing. Returns undefined on failure. */
  run<T>(fn: () => Promise<T>): Promise<T | undefined>;
  setLang(l: Lang): Promise<void>;
  setDark(d: boolean): Promise<void>;
  say(msg: string, kind?: 'ok' | 'error'): void;
}

const emptySettings: Settings = { lang: 'en', dark: false, sampleSeeded: false, nextOrderNumber: 101 };
let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  error: null,
  settings: emptySettings,
  components: [],
  products: [],
  promos: [],
  orders: [],
  ledger: [],
  toast: null,

  async init() {
    try {
      await getDb();
      await repo.ensureInitialSample();
      await get().refresh();
      set({ ready: true });
    } catch (e: any) {
      set({ error: String(e?.message ?? e), ready: true });
    }
  },

  async refresh() {
    const s = await repo.loadAll();
    set({ ...s });
  },

  async run(fn) {
    try {
      const r = await fn();
      await get().refresh();
      return r;
    } catch (e: any) {
      get().say(String(e?.message ?? e), 'error');
      return undefined;
    }
  },

  async setLang(l) {
    set((st) => ({ settings: { ...st.settings, lang: l } })); // instant UI switch
    await repo.setLang(l); // persisted locally
  },

  async setDark(d) {
    set((st) => ({ settings: { ...st.settings, dark: d } }));
    await repo.setDark(d);
  },

  say(msg, kind = 'ok') {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: { id: ++toastSeq, msg, kind } });
    toastTimer = setTimeout(() => set({ toast: null }), 2600);
  },
}));

export function useI18n(): I18n & { qty(q: number, unit: 'g' | 'ml' | 'pcs'): string } {
  const lang = useApp((s) => s.settings.lang);
  return useMemo(() => {
    const i = makeI18n(lang);
    const label = (u: 'g' | 'ml' | 'pcs' | 'kg' | 'L') =>
      u === 'kg' ? (lang === 'ar' ? 'كغ' : 'kg') : u === 'L' ? (lang === 'ar' ? 'ل' : 'L') : i.unitLabel(u);
    return { ...i, qty: (q, unit) => formatQty(q, unit, label) };
  }, [lang]);
}

export function useTheme(): Theme {
  return useApp((s) => (s.settings.dark ? darkTheme : lightTheme));
}

export function useCatalog() {
  const components = useApp((s) => s.components);
  const products = useApp((s) => s.products);
  return useMemo(
    () => ({
      compMap: new Map(components.map((c) => [c.id, c])),
      prodMap: new Map(products.map((p) => [p.id, p])),
    }),
    [components, products],
  );
}
