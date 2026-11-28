import { en } from './en';
import { fr } from './fr';
import { ar } from './ar';
import { extraEn, extraFr, extraAr } from './extra';
import type { BaseUnit, Category, Lang, MovementReason, Order, Promo } from '../domain/types';

type Base = Record<keyof typeof en, string>;
export type Strings = Base & Record<keyof typeof extraEn, string>;

const dict: Record<Lang, Strings> = {
  en: { ...(en as Base), ...extraEn },
  fr: { ...(fr as Base), ...extraFr },
  ar: { ...(ar as Base), ...extraAr },
};

export const LANGUAGES: { code: Lang; label: string; flag: string }[] = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'ar', label: 'العربية', flag: '🇲🇦' },
];

const CURRENCY: Record<Lang, string> = { en: 'MAD', fr: 'MAD', ar: 'درهم' };

const UNIT_AR: Record<BaseUnit, string> = { g: 'غ', ml: 'مل', pcs: 'قطعة' };

const REASONS: Record<Lang, Record<MovementReason, string>> = {
  en: { PURCHASE_PACK: 'Bought Pack', MANUAL_ADJUST: 'Manual +/-', SET_EXACT: 'Set Exact', ORDER_DEDUCT: 'Order Deduct', ORDER_RESTORE: 'Order Restore', INITIAL_SEED: 'Initial Stock' },
  fr: { PURCHASE_PACK: 'Pack Acheté', MANUAL_ADJUST: 'Ajustement +/-', SET_EXACT: 'Valeur Exacte', ORDER_DEDUCT: 'Déduction Cmd', ORDER_RESTORE: 'Restauration Cmd', INITIAL_SEED: 'Stock Initial' },
  ar: { PURCHASE_PACK: 'شراء عبوة', MANUAL_ADJUST: 'تعديل يدوي', SET_EXACT: 'تحديد كمية', ORDER_DEDUCT: 'خصم طلب', ORDER_RESTORE: 'استرجاع طلب', INITIAL_SEED: 'رصيد أولي' },
};

export interface I18n {
  lang: Lang;
  isRtl: boolean;
  t: Strings;
  currency: string;
  alertTitle(count: number): string;
  simulatingSold(n: number, cost: string, profit: string): string;
  unitLabel(u: BaseUnit): string;
  categoryLabel(c: Category): string;
  reasonLabel(r: MovementReason): string;
  relativeTime(epochMs: number): string;
  weekday(index: number): string;
  igDm(order: Order, totalFormatted: string): string;
  igPromo(promo: Promo, promoPrice: string, regular: string, includes: string): string;
}

export function makeI18n(lang: Lang): I18n {
  const t = dict[lang];
  const currency = CURRENCY[lang];
  const hhmm = (ms: number) => {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

  return {
    lang,
    isRtl: lang === 'ar',
    t,
    currency,
    alertTitle: (n) =>
      lang === 'fr' ? `Alertes Stock Bas (${n})` : lang === 'ar' ? `تنبيهات نقص المخزون (${n})` : `Low Stock Alerts (${n})`,
    simulatingSold: (n, cost, profit) =>
      lang === 'fr' ? `Simulation ${n} vendu(s) • Coût total : ${cost} MAD • Profit : ${profit} MAD`
      : lang === 'ar' ? `محاكاة بيع ${n} • التكلفة: ${cost} درهم • الربح: ${profit} درهم`
      : `Simulating ${n} sold • Total cost: ${cost} MAD • Profit: ${profit} MAD`,
    unitLabel: (u) => (lang === 'ar' ? UNIT_AR[u] : u),
    categoryLabel: (c) => (c === 'Ingredient' ? t.catIng : c === 'Packaging' ? t.catPack : t.catOther),
    reasonLabel: (r) => REASONS[lang][r],
    relativeTime: (ms) => {
      const now = Date.now();
      const diff = now - ms;
      if (diff < 120_000) return t.justNow;
      const target = new Date(ms);
      if (sameDay(target, new Date(now))) return `${t.todayLabel}, ${hhmm(ms)}`;
      if (sameDay(target, new Date(now - 86_400_000))) return `${t.yesterdayLabel}, ${hhmm(ms)}`;
      const days = Math.max(1, Math.floor(diff / 86_400_000));
      return lang === 'fr' ? `Il y a ${days}j` : lang === 'ar' ? `منذ ${days} يوم` : `${days}d ago`;
    },
    weekday: (i) => {
      const names: Record<Lang, string[]> = {
        en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        fr: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
        ar: ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'],
      };
      return names[lang][i] ?? '';
    },
    igDm: (o, total) => {
      const stages = [o.baking && t.baking, o.packed && t.packed, o.delivered && t.delivered, o.paid && t.paid].filter(Boolean) as string[];
      const status = (stages.length ? stages : [t.baking]).join(' • ');
      return lang === 'fr'
        ? `Bonjour ${o.customerName} ! Commande ${o.code} (${o.itemsSummary}) — Statut : ${status}. Total à payer : ${total} ${currency}. Merci pour votre confiance !`
        : lang === 'ar'
        ? `مرحباً ${o.customerName}! طلبك رقم ${o.code} (${o.itemsSummary}) — الحالة: ${status}. المجموع: ${total} ${currency}. شكراً لثقتكم في غرانولا وردة!`
        : `Hi ${o.customerName}! Your Warda's Crunshy order ${o.code} (${o.itemsSummary}) is currently: ${status}. Total: ${total} ${currency}. Thank you!`;
    },
    igPromo: (p, price, regular, includes) =>
      lang === 'fr'
        ? `${p.title} — ${p.description}\nInclus : ${includes}\nOffre : ${price} ${currency} (Au lieu de ${regular} ${currency})`
        : lang === 'ar'
        ? `${p.title} — ${p.description}\nيشمل: ${includes}\nالسعر الترويجي: ${price} ${currency} (بدلاً من ${regular} ${currency})`
        : `${p.title} — ${p.description}\nIncludes: ${includes}\nPromo: ${price} ${currency} (Regular ${regular} ${currency})`,
  };
}
