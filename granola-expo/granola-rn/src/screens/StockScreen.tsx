import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, Card, Chip, ChipRow, Empty, Field, IconButton, Pill, Row, Sheet, T, useConfirm } from '../components/ui';
import { useApp, useI18n, useTheme } from '../store/useApp';
import * as repo from '../db/repo';
import { unitCostMad } from '../domain/calc';
import { formatMad, madToInput, parseDecimal, parseMad } from '../domain/money';
import { INPUT_UNITS, bestInputUnit, fromBase, toBase } from '../domain/units';
import type { Category, Component, InputUnit, StockFilter } from '../domain/types';

export const isLow = (c: Component) => c.alertThreshold != null && c.qty <= c.alertThreshold;

export default function StockScreen() {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const components = useApp((s) => s.components);
  const run = useApp((s) => s.run);
  const [filter, setFilter] = useState<StockFilter>('all');
  const [editing, setEditing] = useState<Component | 'new' | null>(null);
  const [adjusting, setAdjusting] = useState<Component | null>(null);
  const confirm = useConfirm();

  const low = useMemo(() => components.filter(isLow), [components]);
  const data = useMemo(
    () => components.filter((c) => (filter === 'all' ? true : filter === 'low' ? isLow(c) : c.category === filter)),
    [components, filter],
  );
  const filters: [StockFilter, string][] = [['all', t.catAll], ['low', t.catLow], ['Ingredient', t.catIng], ['Packaging', t.catPack], ['Other', t.catOther]];

  return (
    <Screen title={t.navStock} subtitle={t.subStock} icon="cube-outline"
      actions={<IconButton icon="add" onPress={() => setEditing('new')} bg={th.primary} color={th.onPrimary} label={t.addComp} />}>
      {low.length > 0 ? (
        <Pressable onPress={() => setFilter('low')} style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: th.dangerBg, borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="warning" size={22} color={th.danger} />
          <View style={{ flex: 1 }}>
            <T size={14} weight="800" color={th.danger}>{i.alertTitle(low.length)}</T>
            <T size={11} color={th.danger}>{t.alertSub}</T>
          </View>
          <T size={12} weight="700" color={th.danger}>{t.viewAlerts}</T>
        </Pressable>
      ) : null}
      <View><ChipRow>{filters.map(([k, l]) => <Chip key={k} label={l} active={filter === k} tone={k === 'low' ? 'warning' : undefined} onPress={() => setFilter(k)} />)}</ChipRow></View>

      <FlatList
        data={data}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
        ListEmptyComponent={<Empty icon="basket-outline" title={t.emptyStockMsg} />}
        renderItem={({ item: c }) => {
          const alert = isLow(c);
          return (
            <Card style={alert ? { borderColor: th.danger, backgroundColor: th.dangerBg + '88' } : undefined}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Row gap={6}>
                    <T size={15} weight="800" style={{ flexShrink: 1 }}>{c.name}</T>
                    {alert ? <Ionicons name="alert-circle" size={16} color={th.danger} /> : null}
                  </Row>
                  <T size={12} muted>{i.categoryLabel(c.category)} · {t.packLabel}: {i.qty(c.packSize, c.unit)} = {formatMad(c.packPrice, 2)} {i.currency}</T>
                  <T size={11} muted>{unitCostMad(c.packPrice, c.packSize).toFixed(3)} {i.currency}/{i.unitLabel(c.unit)}</T>
                  <T size={11} color={alert ? th.danger : th.textMuted}>
                    {c.alertThreshold == null ? t.noAlert : `${t.manualAlert}: ≤ ${i.qty(c.alertThreshold, c.unit)}`}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T size={11} muted>{t.currentLabel}</T>
                  <T size={20} weight="800" color={alert ? th.danger : th.text}>{i.qty(c.qty, c.unit)}</T>
                </View>
              </Row>
              <Row style={{ marginTop: 10 }}>
                <Button small flex variant="outline" icon="swap-vertical" label={t.modifyQty} onPress={() => setAdjusting(c)} />
                <IconButton icon="create-outline" onPress={() => setEditing(c)} label={t.edit} />
                <IconButton icon="trash-outline" color={th.danger} label={t.delete}
                  onPress={() => confirm.ask(t.confirmDeleteCompTitle, t.confirmDeleteCompMsg, t.delete, () => run(() => repo.deleteComponent(c.id)))} />
              </Row>
            </Card>
          );
        }}
      />
      {editing ? <ComponentForm component={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      {adjusting ? <ModifyQty component={components.find((c) => c.id === adjusting.id) ?? adjusting} onClose={() => setAdjusting(null)} /> : null}
      {confirm.node}
    </Screen>
  );
}

/* ───────── Modify Stock Quantity: +1 pack · custom delta · set exact ───────── */
function ModifyQty({ component: c, onClose }: { component: Component; onClose: () => void }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const run = useApp((s) => s.run);
  const say = useApp((s) => s.say);
  const [delta, setDelta] = useState('');
  const [exact, setExact] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const unit = c.unit;

  // Inputs are typed in the base unit (g / ml / pcs) – the same unit stock is stored in.
  const apply = async (mode: repo.AdjustMode, value: number) => {
    const ok = await run(() => repo.adjustStock(c.id, mode, value));
    if (ok !== undefined) { say(t.stockUpdatedMsg); onClose(); }
  };

  const applyDelta = () => {
    const s = delta.trim().replace(',', '.');
    const v = /^[+-]?\d+(\.\d+)?$/.test(s) ? Math.round(parseFloat(s)) : null;
    if (v == null || v === 0) return setErr(t.validationPositiveNumber);
    setErr(null);
    apply('DELTA', v);
  };
  const applyExact = () => {
    const v = parseDecimal(exact);
    if (v == null) return setErr(t.validationPositiveNumber);
    setErr(null);
    apply('SET_EXACT', Math.round(v));
  };

  return (
    <Sheet visible title={`${t.modifyQty} · ${c.name}`} onClose={onClose}>
      <Card style={{ backgroundColor: th.surfaceAlt, marginBottom: 14 }}>
        <Row><T muted style={{ flex: 1 }}>{t.currentLabel}</T><T size={18} weight="800">{i.qty(c.qty, unit)}</T></Row>
      </Card>

      <Button variant="soft" icon="add-circle-outline" label={`${t.plusBoughtPack} (+${i.qty(c.packSize, unit)})`} onPress={() => apply('PLUS_PACK', 0)} />

      <View style={{ height: 16 }} />
      <Field label={`${t.deltaPlaceholder} (${i.unitLabel(unit)})`} value={delta} onChangeText={setDelta} keyboardType="numbers-and-punctuation" />
      <Button variant="outline" label={t.applyDelta} onPress={applyDelta} />

      <View style={{ height: 16 }} />
      <Field label={`${t.exactPlaceholder} (${i.unitLabel(unit)})`} value={exact} onChangeText={setExact} keyboardType="decimal-pad" />
      <Button variant="outline" label={t.setExact} onPress={applyExact} />
      {err ? <T size={12} color={th.danger} style={{ marginTop: 8 }}>{err}</T> : null}
    </Sheet>
  );
}

/* ───────── Add / edit component ───────── */
function ComponentForm({ component: c, onClose }: { component: Component | null; onClose: () => void }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const run = useApp((s) => s.run);

  const initialUnit: InputUnit = c ? bestInputUnit(c.unit, c.packSize, c.qty, c.alertThreshold ?? 0) : 'g';
  const show = (q: number) => String(c ? fromBase(q, initialUnit) : '');
  const [name, setName] = useState(c?.name ?? '');
  const [category, setCategory] = useState<Category>(c?.category ?? 'Ingredient');
  const [unit, setUnit] = useState<InputUnit>(initialUnit);
  const [packSize, setPackSize] = useState(c ? show(c.packSize) : '');
  const [packPrice, setPackPrice] = useState(c ? madToInput(c.packPrice) : '');
  const [qty, setQty] = useState(c ? show(c.qty) : '');
  const [alertQty, setAlertQty] = useState(c?.alertThreshold != null ? show(c.alertThreshold) : '');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const sizeV = parseDecimal(packSize), priceM = parseMad(packPrice), qtyV = parseDecimal(qty || '0');
  const alertV = alertQty.trim() === '' ? null : parseDecimal(alertQty);
  const valid = name.trim() && sizeV != null && sizeV > 0 && priceM != null && qtyV != null && (alertQty.trim() === '' || alertV != null);

  const preview = sizeV && sizeV > 0 && priceM != null ? unitCostMad(priceM, toBase(sizeV, unit).qty) : null;

  const save = async () => {
    setSubmitted(true);
    if (!valid || sizeV == null || priceM == null || qtyV == null) return;
    const base = toBase(sizeV, unit).unit;
    setSaving(true);
    const ok = await run(() => repo.saveComponent({
      id: c?.id, name, category, unit: base, packSize: toBase(sizeV, unit).qty, packPrice: priceM,
      qty: toBase(qtyV, unit).qty, alertThreshold: alertV == null ? null : toBase(alertV, unit).qty,
    }));
    setSaving(false);
    if (ok !== undefined) onClose();
  };

  const cats: [Category, string][] = [['Ingredient', t.catIng], ['Packaging', t.catPack], ['Other', t.catOther]];
  const bad = (cond: boolean) => (submitted && cond ? t.validationPositiveNumber : null);

  return (
    <Sheet visible title={c ? t.editComp : t.addComp} onClose={onClose} footer={<Button label={t.saveComp} icon="checkmark" loading={saving} onPress={save} />}>
      <Field label={t.compNameLbl} value={name} onChangeText={setName} autoCapitalize="words" error={submitted && !name.trim() ? t.validationRequired : null} />
      <T size={12} weight="600" muted style={{ marginBottom: 6 }}>{t.compCategoryLbl}</T>
      <Row wrap style={{ marginBottom: 14 }}>{cats.map(([k, l]) => <Chip key={k} label={l} active={category === k} onPress={() => setCategory(k)} />)}</Row>
      <T size={12} weight="600" muted style={{ marginBottom: 6 }}>{t.compUnitLbl}</T>
      <Row wrap style={{ marginBottom: 14 }}>{INPUT_UNITS.map((u) => <Chip key={u} label={u === 'pcs' ? i.unitLabel('pcs') : u} active={unit === u} onPress={() => setUnit(u)} />)}</Row>
      <Field label={t.compPackSizeLbl} value={packSize} onChangeText={setPackSize} keyboardType="decimal-pad" suffix={unit} error={bad(!(sizeV != null && sizeV > 0))} />
      <Field label={t.compPackPriceLbl} value={packPrice} onChangeText={setPackPrice} keyboardType="decimal-pad" suffix={i.currency} error={bad(priceM == null)}
        hint={preview != null ? `≈ ${preview.toFixed(4)} ${i.currency}/${unit === 'kg' ? 'g' : unit === 'L' ? 'ml' : i.unitLabel(toBase(1, unit).unit)}` : undefined} />
      <Field label={t.compQtyLbl} value={qty} onChangeText={setQty} keyboardType="decimal-pad" suffix={unit} error={bad(qtyV == null)} />
      <Field label={t.compAlertThresholdLbl} value={alertQty} onChangeText={setAlertQty} keyboardType="decimal-pad" suffix={unit} hint={t.thresholdHint}
        error={bad(alertQty.trim() !== '' && alertV == null)} />
      {c && isLow(c) ? <Pill tone="bad" text={i.alertTitle(1)} /> : null}
    </Sheet>
  );
}
