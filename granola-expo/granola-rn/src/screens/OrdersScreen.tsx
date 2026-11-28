import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, Card, Chip, ChipRow, ConfirmDialog, Divider, Empty, Field, IconButton, Pill, Row, SearchBox, Sheet, Stepper, StatusChip, T, useConfirm } from '../components/ui';
import { useApp, useCatalog, useI18n, useTheme } from '../store/useApp';
import * as repo from '../db/repo';
import { orderFinancials, productUnitCost, promoTotalCost, promoRegularValue } from '../domain/calc';
import { formatMad, formatMadCompact, madToInput, parseMad } from '../domain/money';
import type { Order, OrderFilter, OrderLine, Shortage, Stage } from '../domain/types';

const STAGES: Stage[] = ['baking', 'packed', 'delivered', 'paid'];

function matches(o: Order, q: string) {
  const s = q.trim().toLowerCase().replace(/^@/, '');
  if (!s) return true;
  return [o.customerName, o.handle.replace(/^@/, ''), o.code, o.city].some((f) => f.toLowerCase().includes(s));
}

function passes(o: Order, f: OrderFilter) {
  const done = o.delivered && o.paid;
  switch (f) {
    case 'progress': return !done;
    case 'baking': return o.baking;
    case 'unpaid': return !o.paid;
    case 'completed': return done;
    default: return true;
  }
}

export default function OrdersScreen() {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const orders = useApp((s) => s.orders);
  const run = useApp((s) => s.run);
  const say = useApp((s) => s.say);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [editing, setEditing] = useState<Order | 'new' | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [shortage, setShortage] = useState<{ orderId: number; list: Shortage[] } | null>(null);
  const confirm = useConfirm();

  const data = useMemo(() => orders.filter((o) => passes(o, filter) && matches(o, query)), [orders, filter, query]);

  const copyDm = async (o: Order) => {
    await Clipboard.setStringAsync(i.igDm(o, formatMad(orderFinancials(o).clientPays)));
    say(t.dmCopied);
  };

  const toggleStock = async (o: Order, allowNegative = false) => {
    setBusyId(o.id);
    try {
      if (o.stockDeducted) {
        const r = await run(() => repo.restoreStock(o.id));
        if (r?.ok) say(t.stockRestored);
      } else {
        const r = await run(() => repo.deductStock(o.id, allowNegative));
        if (r && !r.ok && r.shortages) setShortage({ orderId: o.id, list: r.shortages });
        else if (r?.ok) say(t.stockDeducted);
      }
    } finally {
      setBusyId(null);
    }
  };

  const filters: [OrderFilter, string][] = [['all', t.filterAll], ['progress', t.filterProgress], ['baking', t.filterBaking], ['unpaid', t.filterUnpaid], ['completed', t.filterCompleted]];

  return (
    <Screen title={t.navOrders} subtitle={t.subOrders} icon="cube-outline"
      actions={<IconButton icon="add" onPress={() => setEditing('new')} bg={th.primary} color={th.onPrimary} label={t.newOrder} />}>
      <SearchBox value={query} onChangeText={setQuery} placeholder={t.searchPlaceholder} />
      <View style={{ marginTop: 8 }}>
        <ChipRow>{filters.map(([k, label]) => <Chip key={k} label={label} active={filter === k} onPress={() => setFilter(k)} />)}</ChipRow>
      </View>
      <FlatList
        data={data}
        keyExtractor={(o) => String(o.id)}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
        ListEmptyComponent={<Empty icon="receipt-outline" title={t.emptyOrdersMsg} hint={t.emptyOrdersHint} />}
        renderItem={({ item: o }) => {
          const f = orderFinancials(o);
          return (
            <Card>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 1 }}>
                  <Row><T size={16} weight="800">{o.code}</T><T size={11} muted>{i.relativeTime(o.createdAt)}</T></Row>
                  <T size={14} weight="600">{o.customerName}</T>
                  {o.handle ? <T size={12} muted>{o.handle}</T> : null}
                  {o.city ? <Row gap={3}><Ionicons name="location-outline" size={12} color={th.textMuted} /><T size={12} muted>{o.city}</T></Row> : null}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T size={16} weight="800">{formatMadCompact(f.clientPays)} {i.currency}</T>
                  <T size={12} weight="700" color={f.net >= 0 ? th.success : th.danger}>{formatMadCompact(f.net, true)}</T>
                </View>
              </Row>
              {o.itemsSummary ? <T size={12} muted style={{ marginTop: 6 }} numberOfLines={2}>{o.itemsSummary}</T> : null}
              <Row wrap style={{ marginTop: 10 }}>
                {STAGES.map((s) => (
                  <StatusChip key={s} kind={s} label={t[s]} on={o[s]} onPress={() => run(() => repo.toggleStage(o.id, s))} />
                ))}
              </Row>
              <Row style={{ marginTop: 10 }}>
                <Button small flex variant="outline" icon="paper-plane-outline" label={t.copyDm} onPress={() => copyDm(o)} />
                <Button small flex variant={o.stockDeducted ? 'soft' : 'outline'} icon={o.stockDeducted ? 'arrow-undo-outline' : 'cube-outline'}
                  label={o.stockDeducted ? t.restoreStock : t.deductStock} loading={busyId === o.id} onPress={() => toggleStock(o)} />
                <IconButton icon="create-outline" onPress={() => setEditing(o)} label={t.edit} />
                <IconButton icon="trash-outline" color={th.danger} label={t.delete}
                  onPress={() => confirm.ask(t.confirmDeleteOrderTitle, t.confirmDeleteOrderMsg, t.delete, () => run(() => repo.deleteOrder(o.id)))} />
              </Row>
            </Card>
          );
        }}
      />

      {editing ? <OrderEditor order={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      {confirm.node}
      <ConfirmDialog visible={!!shortage} title={t.shortageDialogTitle}
        message={`${t.shortageDialogMsg}\n\n${(shortage?.list ?? []).map((s) => `• ${s.name}: ${i.qty(s.needed, s.unit)} / ${i.qty(s.available, s.unit)}`).join('\n')}`}
        confirmLabel={t.deductAnyway} danger
        onCancel={() => setShortage(null)}
        onConfirm={() => { const s = shortage; setShortage(null); const o = orders.find((x) => x.id === s?.orderId); if (o) toggleStock(o, true); }} />
    </Screen>
  );
}

/* ───────────────────────── Editor ───────────────────────── */

const keyOf = (l: Pick<OrderLine, 'productId' | 'promoId' | 'id'>) =>
  l.productId != null ? `p${l.productId}` : l.promoId != null ? `x${l.promoId}` : `o${l.id}`;

function OrderEditor({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const products = useApp((s) => s.products);
  const promos = useApp((s) => s.promos);
  const run = useApp((s) => s.run);
  const say = useApp((s) => s.say);
  const { compMap, prodMap } = useCatalog();

  const [name, setName] = useState(order?.customerName ?? '');
  const [handle, setHandle] = useState(order?.handle ?? '');
  const [phone, setPhone] = useState(order?.phone ?? '');
  const [city, setCity] = useState(order?.city ?? '');
  const [notes, setNotes] = useState(order?.notes ?? '');
  const [fee, setFee] = useState(order ? madToInput(order.clientFee) : '');
  const [courier, setCourier] = useState(order ? madToInput(order.courierCost) : '');
  const [discount, setDiscount] = useState(order ? madToInput(order.discount) : '');
  const [lines, setLines] = useState<OrderLine[]>(order?.lines ?? []);
  const [stages, setStages] = useState<Record<Stage, boolean>>(
    order ? { baking: order.baking, packed: order.packed, delivered: order.delivered, paid: order.paid } : { baking: true, packed: false, delivered: false, paid: false },
  );
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  // Catalog rows (current prices) + any old lines whose product no longer exists.
  const rows = useMemo(() => {
    const out: { key: string; label: string; sell: number; cost: number; productId: number | null; promoId: number | null }[] = [];
    for (const p of products) out.push({ key: `p${p.id}`, label: p.name, sell: p.sellPrice, cost: productUnitCost(p, compMap), productId: p.id, promoId: null });
    for (const x of promos) out.push({ key: `x${x.id}`, label: x.title, sell: x.promoPrice, cost: promoTotalCost(x, prodMap, compMap), productId: null, promoId: x.id });
    return out;
  }, [products, promos, compMap, prodMap]);
  const orphans = lines.filter((l) => !rows.some((r) => r.key === keyOf(l)));

  const qtyOf = (key: string) => lines.find((l) => keyOf(l) === key)?.qty ?? 0;
  const setQty = (key: string, qty: number, seed?: (typeof rows)[number]) => {
    setLines((cur) => {
      const idx = cur.findIndex((l) => keyOf(l) === key);
      if (idx >= 0) return cur.map((l, n) => (n === idx ? { ...l, qty } : l)); // keeps the historical snapshot
      if (!seed || qty <= 0) return cur;
      return [...cur, { productId: seed.productId, promoId: seed.promoId, label: seed.label, qty, unitSell: seed.sell, unitCost: seed.cost }];
    });
  };

  const feeM = parseMad(fee || '0'), courierM = parseMad(courier || '0'), discM = parseMad(discount || '0');
  const active = lines.filter((l) => l.qty > 0);
  const subtotal = active.reduce((s, l) => s + l.unitSell * l.qty, 0);
  const packCost = active.reduce((s, l) => s + l.unitCost * l.qty, 0);
  const fin = orderFinancials({ subtotal, packCost, clientFee: feeM ?? 0, courierCost: courierM ?? 0, discount: discM ?? 0 });

  const errs = {
    name: submitted && !name.trim() ? t.validationRequired : null,
    fee: feeM == null ? t.validationPositiveNumber : null,
    courier: courierM == null ? t.validationPositiveNumber : null,
    discount: discM == null ? t.validationPositiveNumber : null,
    items: submitted && active.length === 0 ? t.needItems : null,
  };

  const save = async () => {
    setSubmitted(true);
    if (!name.trim() || feeM == null || courierM == null || discM == null || active.length === 0) return;
    setSaving(true);
    const res = await run(() => repo.saveOrder({ id: order?.id, customerName: name, handle, phone, city, notes, clientFee: feeM, courierCost: courierM, discount: discM, lines: active, stages }));
    setSaving(false);
    if (res) {
      if (res.resync === 'ok') say(t.stockResynced);
      else if (res.resync === 'failed') say(t.stockResyncFailed, 'error');
      onClose();
    }
  };

  return (
    <Sheet visible title={order ? `${t.editOrder} ${order.code}` : t.newOrder} onClose={onClose}
      footer={<Button label={t.saveOrder} icon="checkmark" onPress={save} loading={saving} />}>
      <Field label={t.lblName} value={name} onChangeText={setName} error={errs.name} autoCapitalize="words" />
      <Field label={t.lblHandle} value={handle} onChangeText={setHandle} autoCapitalize="none" placeholder="@" />
      <Field label={t.lblPhone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label={t.lblCity} value={city} onChangeText={setCity} />

      <T size={13} weight="700" style={{ marginBottom: 6 }}>{t.lblItems}</T>
      <Card style={{ gap: 10, marginBottom: errs.items ? 2 : 12 }}>
        {rows.length === 0 && orphans.length === 0 ? <T size={12} muted>{t.emptyFormulasMsg}</T> : null}
        {[...rows, ...orphans.map((l) => ({ key: keyOf(l), label: l.label, sell: l.unitSell, cost: l.unitCost, productId: l.productId, promoId: l.promoId }))].map((r) => (
          <Row key={r.key}>
            <View style={{ flex: 1 }}>
              <T size={13} weight="600">{r.label}</T>
              <T size={11} muted>{formatMadCompact(r.sell)} {i.currency}</T>
            </View>
            <Stepper value={qtyOf(r.key)} onChange={(n) => setQty(r.key, n, r)} />
          </Row>
        ))}
      </Card>
      {errs.items ? <T size={11} color={th.danger} style={{ marginBottom: 10 }}>{errs.items}</T> : null}

      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><Field label={t.lblClientFee} value={fee} onChangeText={setFee} keyboardType="decimal-pad" suffix={i.currency} error={errs.fee} /></View>
        <View style={{ flex: 1 }}><Field label={t.lblCourierCost} value={courier} onChangeText={setCourier} keyboardType="decimal-pad" suffix={i.currency} error={errs.courier} /></View>
      </Row>
      <Field label={t.lblDiscount} value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" suffix={i.currency} error={errs.discount} />

      <Card style={{ backgroundColor: th.surfaceAlt, gap: 6, marginBottom: 12 }}>
        <Row><T muted style={{ flex: 1 }}>{t.lblSubtotal}</T><T weight="600">{formatMad(subtotal, 2)}</T></Row>
        <Row><T muted style={{ flex: 1 }}>{t.lblPackCost}</T><T weight="600">{formatMad(packCost, 2)}</T></Row>
        <Divider />
        <Row><T weight="800" style={{ flex: 1 }}>{t.lblTotalPays}</T><T weight="800">{formatMad(fin.clientPays, 2)} {i.currency}</T></Row>
        <Row><T weight="700" style={{ flex: 1 }} color={fin.net >= 0 ? th.success : th.danger}>{t.lblEstProfit}</T><T weight="800" color={fin.net >= 0 ? th.success : th.danger}>{formatMad(fin.net, 2, true)} {i.currency}</T></Row>
      </Card>

      <T size={13} weight="700" style={{ marginBottom: 6 }}>{t.status}</T>
      <Row wrap style={{ marginBottom: 14 }}>
        {STAGES.map((s) => <StatusChip key={s} kind={s} label={t[s]} on={stages[s]} onPress={() => setStages((cur) => ({ ...cur, [s]: !cur[s] }))} />)}
      </Row>

      <Field label={t.lblNotes} value={notes} onChangeText={setNotes} multiline />
      {order?.stockDeducted ? <Pill tone="warn" text={t.stockDeducted} /> : null}
    </Sheet>
  );
}
