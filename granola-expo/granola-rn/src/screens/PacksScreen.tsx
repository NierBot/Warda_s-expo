import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Button, Card, Chip, ChipRow, Divider, Empty, Field, IconButton, Pill, Row, Sheet, Stepper, T, useConfirm } from '../components/ui';
import { useApp, useCatalog, useI18n, useTheme } from '../store/useApp';
import * as repo from '../db/repo';
import { leftoverRow, limitingComponent, lineCost, marginPercent, productMaxBuildable, productUnitCost } from '../domain/calc';
import { formatMad, formatMadCompact, madToInput, parseDecimal, parseIntStrict, parseMad } from '../domain/money';
import type { Product } from '../domain/types';

export default function PacksScreen({ navigation }: { navigation?: { goBack(): void } }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const products = useApp((s) => s.products);
  const run = useApp((s) => s.run);
  const { compMap } = useCatalog();
  const [selId, setSelId] = useState<number | null>(null);
  const [n, setN] = useState(5);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    if (products.length && !products.some((p) => p.id === selId)) setSelId(products[0].id);
    if (!products.length) setSelId(null);
  }, [products, selId]);

  const p = products.find((x) => x.id === selId) ?? null;

  const calc = useMemo(() => {
    if (!p) return null;
    const unitCost = productUnitCost(p, compMap);
    const profitPer = p.sellPrice - unitCost;
    const rows = p.lines.flatMap((l) => {
      const c = compMap.get(l.componentId);
      return c ? [leftoverRow(c, l.qtyPerPack, n)] : [];
    });
    return {
      unitCost, profitPer,
      totalCost: unitCost * n, totalProfit: profitPer * n,
      margin: marginPercent(p.sellPrice, unitCost),
      max: productMaxBuildable(p, compMap),
      limiting: limitingComponent(p, compMap),
      rows,
      anyShortage: rows.some((r) => r.shortage),
    };
  }, [p, compMap, n]);

  const stat = (label: string, value: string, color?: string) => (
    <Card style={{ flex: 1, gap: 2, padding: 12 }}>
      <T size={11} muted>{label}</T>
      <T size={17} weight="800" color={color}>{value}</T>
    </Card>
  );

  return (
    <Screen title={t.subPacks} icon={navigation ? undefined : 'calculator-outline'} onBack={navigation?.goBack}
      actions={<IconButton icon="add" onPress={() => setEditing('new')} bg={th.primary} color={th.onPrimary} label={t.newFormula} />}>
      {products.length === 0 || !p || !calc ? (
        <Empty icon="flask-outline" title={t.emptyFormulasMsg} />
      ) : (
        <>
          <View><ChipRow>{products.map((x) => <Chip key={x.id} label={x.name} active={x.id === p.id} onPress={() => setSelId(x.id)} />)}</ChipRow></View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
            <Card>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={17} weight="800">{p.name}</T>
                  <T size={12} muted>{t.sellLabel}: {formatMadCompact(p.sellPrice)} {i.currency}{p.netWeightG ? ` · ${p.netWeightG} g` : ''}</T>
                  <T size={12} muted>{t.overheadLabel}: {formatMadCompact(p.overhead)} {i.currency}{t.perPackSuffix}</T>
                </View>
                <IconButton icon="create-outline" onPress={() => setEditing(p)} label={t.edit} />
                <IconButton icon="trash-outline" color={th.danger} label={t.delete}
                  onPress={() => confirm.ask(t.confirmDeleteFormulaTitle, t.confirmDeleteFormulaMsg, t.delete, () => run(() => repo.deleteProduct(p.id)))} />
              </Row>
              <Divider />
              <Row>
                <T weight="700" style={{ flex: 1 }}>{t.packsToMake}</T>
                <Stepper value={n} min={1} onChange={setN} />
              </Row>
            </Card>

            <Row>{stat(`${t.unitCost}${t.perPackSuffix}`, `${formatMad(calc.unitCost, 2)} ${i.currency}`)}{stat(`${t.netProfit}${t.perPackSuffix}`, `${formatMad(calc.profitPer, 2)} ${i.currency}`, calc.profitPer >= 0 ? th.success : th.danger)}</Row>
            <Row>{stat(`${t.kpiCosts} (×${n})`, `${formatMad(calc.totalCost, 2)} ${i.currency}`)}{stat(`${t.totalProfit} (×${n})`, `${formatMad(calc.totalProfit, 2)} ${i.currency}`, calc.totalProfit >= 0 ? th.success : th.danger)}</Row>

            <Card style={{ gap: 6 }}>
              <Row><T muted style={{ flex: 1 }}>{t.marginPct}</T><T weight="800" color={calc.margin >= 0 ? th.success : th.danger}>{calc.margin}%</T></Row>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: th.surfaceAlt, overflow: 'hidden' }}>
                <View style={{ height: 8, width: `${Math.max(0, Math.min(100, calc.margin))}%`, backgroundColor: calc.margin >= 0 ? th.success : th.danger }} />
              </View>
            </Card>

            <Card style={{ gap: 4 }}>
              <Row><T weight="700" style={{ flex: 1 }}>{t.maxBuildable}</T><T size={18} weight="800">{calc.max} {t.packsUnit}</T></Row>
              {calc.limiting ? <T size={12} muted>{t.limiting}: {calc.limiting.name} ({i.qty(calc.limiting.qty, calc.limiting.unit)})</T> : null}
            </Card>

            <Row><T size={16} weight="800" style={{ flex: 1 }}>{t.leftoverTitle}</T>{calc.anyShortage ? <Pill tone="bad" text={t.shortage} /> : null}</Row>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <Row style={{ backgroundColor: th.surfaceAlt, paddingHorizontal: 12, paddingVertical: 8 }}>
                <T size={11} weight="700" muted style={{ flex: 1.5 }}>{t.colComponent}</T>
                <T size={11} weight="700" muted style={{ flex: 1.2 }} center>{t.colUsedPacks}</T>
                <T size={11} weight="700" muted style={{ flex: 1.2 }} center>{t.colLeftRem}</T>
                <T size={11} weight="700" muted style={{ flex: 0.9 }} center>{t.lineCostLbl}</T>
              </Row>
              {calc.rows.map((r, idx) => (
                <Row key={r.component.id} style={{ paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: idx ? 0.5 : 0, borderTopColor: th.border, backgroundColor: r.shortage ? th.dangerBg : 'transparent' }}>
                  <T size={12} weight="600" style={{ flex: 1.5 }}>{r.component.name}</T>
                  <View style={{ flex: 1.2 }}>
                    <T size={12} center>{i.qty(r.used, r.component.unit)}</T>
                    <T size={10} muted center>{r.packsOpened} {t.pkShort}</T>
                  </View>
                  <View style={{ flex: 1.2 }}>
                    <T size={12} center>{i.qty(r.leftoverInPack, r.component.unit)}</T>
                    {r.shortage
                      ? <T size={10} weight="800" color={th.danger} center>{t.shortage}: {i.qty(r.remaining, r.component.unit)}</T>
                      : <T size={10} muted center>{i.qty(r.remaining, r.component.unit)}</T>}
                  </View>
                  <T size={12} style={{ flex: 0.9 }} center>{formatMad(r.cost, 2)}</T>
                </Row>
              ))}
            </Card>
          </ScrollView>
        </>
      )}
      {editing ? <FormulaForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(id) => setSelId(id)} /> : null}
      {confirm.node}
    </Screen>
  );
}

function FormulaForm({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: (id: number) => void }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const components = useApp((s) => s.components);
  const run = useApp((s) => s.run);
  const [name, setName] = useState(product?.name ?? '');
  const [weight, setWeight] = useState(product?.netWeightG ? String(product.netWeightG) : '');
  const [sell, setSell] = useState(product ? madToInput(product.sellPrice) : '');
  const [overhead, setOverhead] = useState(product ? madToInput(product.overhead) : '');
  const [lines, setLines] = useState<{ componentId: number; qty: string }[]>(product?.lines.map((l) => ({ componentId: l.componentId, qty: String(l.qtyPerPack) })) ?? []);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const sellM = parseMad(sell), overM = parseMad(overhead || '0'), weightV = weight.trim() === '' ? 0 : parseIntStrict(weight);
  const parsedLines = lines.map((l) => ({ componentId: l.componentId, q: parseDecimal(l.qty) }));
  const linesOk = parsedLines.length > 0 && parsedLines.every((l) => l.q != null && l.q > 0);
  const cname = (id: number) => components.find((c) => c.id === id);

  const costPreview = parsedLines.reduce((s, l) => {
    const c = cname(l.componentId);
    return c && l.q ? s + lineCost(Math.round(l.q), c.packPrice, c.packSize) : s;
  }, overM ?? 0);

  const save = async () => {
    setSubmitted(true);
    if (!name.trim() || sellM == null || overM == null || weightV == null || !linesOk) return;
    setSaving(true);
    const id = await run(() => repo.saveProduct({
      id: product?.id, name, netWeightG: weightV, sellPrice: sellM, overhead: overM,
      lines: parsedLines.map((l) => ({ componentId: l.componentId, qtyPerPack: Math.round(l.q as number) })),
    }));
    setSaving(false);
    if (id !== undefined) { onSaved(id); onClose(); }
  };

  const available = components.filter((c) => !lines.some((l) => l.componentId === c.id));

  return (
    <Sheet visible title={product ? t.editFormula : t.newFormula} onClose={onClose} footer={<Button label={t.saveFormula} icon="checkmark" loading={saving} onPress={save} />}>
      <Field label={t.formulaNameLbl} value={name} onChangeText={setName} autoCapitalize="words" error={submitted && !name.trim() ? t.validationRequired : null} />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><Field label={t.weight} value={weight} onChangeText={setWeight} keyboardType="number-pad" suffix="g" error={submitted && weightV == null ? t.validationPositiveNumber : null} /></View>
        <View style={{ flex: 1 }}><Field label={t.formulaSellLbl} value={sell} onChangeText={setSell} keyboardType="decimal-pad" suffix={i.currency} error={submitted && sellM == null ? t.validationPositiveNumber : null} /></View>
      </Row>
      <Field label={t.formulaOverheadLbl} value={overhead} onChangeText={setOverhead} keyboardType="decimal-pad" suffix={i.currency} error={submitted && overM == null ? t.validationPositiveNumber : null} />

      <T size={13} weight="700" style={{ marginBottom: 6 }}>{t.formulaIngredientsLbl}</T>
      {lines.map((l, idx) => {
        const c = cname(l.componentId);
        return (
          <Row key={l.componentId} style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Field label={c?.name ?? '?'} value={l.qty} keyboardType="decimal-pad" suffix={c ? i.unitLabel(c.unit) : ''}
                onChangeText={(v) => setLines((cur) => cur.map((x, n) => (n === idx ? { ...x, qty: v } : x)))}
                error={submitted && !(parseDecimal(l.qty) && (parseDecimal(l.qty) as number) > 0) ? t.validationPositiveNumber : null} />
            </View>
            <View style={{ paddingTop: 18 }}><IconButton icon="close-circle" color={th.danger} onPress={() => setLines((cur) => cur.filter((_, n) => n !== idx))} /></View>
          </Row>
        );
      })}
      {submitted && lines.length === 0 ? <T size={11} color={th.danger} style={{ marginBottom: 6 }}>{t.needItems}</T> : null}
      {available.length > 0 ? (
        <>
          <T size={12} muted style={{ marginBottom: 6 }}>{t.addLine}</T>
          <Row wrap style={{ marginBottom: 14 }}>
            {available.map((c) => <Chip key={c.id} label={`+ ${c.name}`} onPress={() => setLines((cur) => [...cur, { componentId: c.id, qty: '' }])} />)}
          </Row>
        </>
      ) : null}
      <Card style={{ backgroundColor: th.surfaceAlt }}>
        <Row><T muted style={{ flex: 1 }}>{t.unitCost}{t.perPackSuffix}</T><T weight="800">{formatMad(costPreview, 2)} {i.currency}</T></Row>
      </Card>
    </Sheet>
  );
}
