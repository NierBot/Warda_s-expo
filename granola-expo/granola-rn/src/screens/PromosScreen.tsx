import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, Card, Chip, Divider, Empty, Field, IconButton, Pill, Row, Sheet, Stepper, T, useConfirm } from '../components/ui';
import { useApp, useCatalog, useI18n, useTheme } from '../store/useApp';
import * as repo from '../db/repo';
import { leftoverRow, maxBuildable, promoRegularValue, promoRequirements, promoTotalCost } from '../domain/calc';
import { formatMad, formatMadCompact, madToInput, parseMad } from '../domain/money';
import type { Promo } from '../domain/types';

export default function PromosScreen({ navigation }: { navigation?: { goBack(): void } }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const promos = useApp((s) => s.promos);
  const run = useApp((s) => s.run);
  const say = useApp((s) => s.say);
  const { compMap, prodMap } = useCatalog();
  const [editing, setEditing] = useState<Promo | 'new' | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [sim, setSim] = useState(5);
  const confirm = useConfirm();

  const includesText = (p: Promo) =>
    [...p.products.map((x) => `${x.qty}× ${prodMap.get(x.productId)?.name ?? '?'}`), ...p.bonus.map((x) => `${x.qty}× ${compMap.get(x.componentId)?.name ?? '?'}`)].join(', ');

  const copyPost = async (p: Promo) => {
    const text = i.igPromo(p, formatMadCompact(p.promoPrice), formatMadCompact(promoRegularValue(p, prodMap)), includesText(p));
    await Clipboard.setStringAsync(text);
    say(t.postCopied);
  };

  return (
    <Screen title={t.subPromos} icon={navigation ? undefined : 'gift-outline'} onBack={navigation?.goBack}
      actions={<IconButton icon="add" onPress={() => setEditing('new')} bg={th.primary} color={th.onPrimary} label={t.newPromo} />}>
      <FlatList
        data={promos}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}
        ListEmptyComponent={<Empty icon="gift-outline" title={t.emptyPromosMsg} />}
        renderItem={({ item: p }) => {
          const regular = promoRegularValue(p, prodMap);
          const cost = promoTotalCost(p, prodMap, compMap);
          const net = p.promoPrice - cost;
          const savings = Math.max(0, regular - p.promoPrice);
          const pct = regular > 0 ? Math.floor((savings * 100) / regular) : 0;
          const req = promoRequirements(p, prodMap);
          const max = maxBuildable([...req].map(([id, need]) => ({ stock: compMap.get(id)?.qty ?? 0, need })));
          const expanded = open === p.id;
          const rows = [...req].flatMap(([id, per]) => { const c = compMap.get(id); return c ? [leftoverRow(c, per, sim)] : []; });
          const belowCost = net < 0;

          return (
            <Card style={{ gap: 8 }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={17} weight="800">{p.title}</T>
                  {p.description ? <T size={12} muted>{p.description}</T> : null}
                  <T size={12} muted>{includesText(p)}</T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T size={20} weight="800">{formatMadCompact(p.promoPrice)} {i.currency}</T>
                  {pct > 0 ? <Pill tone="ok" text={`${t.clientSavesPct} ${pct}%`} /> : null}
                </View>
              </Row>
              <Divider />
              <Row><T muted style={{ flex: 1 }}>{t.regularVal}</T><T weight="600">{formatMadCompact(regular)} {i.currency}</T></Row>
              <Row><T muted style={{ flex: 1 }}>{t.clientSaves}</T><T weight="600">{formatMadCompact(savings)} {i.currency} ({pct}%)</T></Row>
              <Row><T muted style={{ flex: 1 }}>{t.promoProfit}</T><T weight="800" color={belowCost ? th.danger : th.success}>{formatMad(net, 2, true)} {i.currency}</T></Row>
              {belowCost ? (
                <Row gap={6} style={{ backgroundColor: th.dangerBg, padding: 8, borderRadius: 10 }}>
                  <Ionicons name="warning" size={16} color={th.danger} /><T size={12} weight="700" color={th.danger} style={{ flex: 1 }}>{t.belowCost}</T>
                </Row>
              ) : null}
              <Row><T muted style={{ flex: 1 }}>{t.maxPromos}</T><T weight="700">{max}</T></Row>

              <Button small variant="soft" icon={expanded ? 'chevron-up' : 'chevron-down'} label={t.leftoversToggle} onPress={() => setOpen(expanded ? null : p.id)} />
              {expanded ? (
                <View style={{ gap: 8 }}>
                  <Row><T weight="600" style={{ flex: 1 }}>{t.simulate}</T><Stepper value={sim} min={1} onChange={setSim} /></Row>
                  <T size={12} muted>{i.simulatingSold(sim, formatMad(cost * sim, 2), formatMad(net * sim, 2))}</T>
                  <Card style={{ padding: 0, overflow: 'hidden' }}>
                    {rows.map((r, idx) => (
                      <View key={r.component.id} style={{ paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: idx ? 0.5 : 0, borderTopColor: th.border, backgroundColor: r.shortage ? th.dangerBg : 'transparent', gap: 2 }}>
                        <Row><T size={12} weight="700" style={{ flex: 1 }}>{r.component.name}</T><T size={12} weight="600">{formatMad(r.cost, 2)} {i.currency}</T></Row>
                        <T size={11} muted>
                          {t.qtyUsed} {i.qty(r.used, r.component.unit)} · {r.packsOpened} {t.pkShort} {t.opened} · {t.leftOver} {i.qty(r.leftoverInPack, r.component.unit)}
                        </T>
                        <T size={11} weight={r.shortage ? '800' : '400'} color={r.shortage ? th.danger : th.textMuted}>
                          {r.shortage ? `${t.shortage}: ${i.qty(r.remaining, r.component.unit)}` : `${t.remainingStock} ${i.qty(r.remaining, r.component.unit)}`}
                        </T>
                      </View>
                    ))}
                  </Card>
                </View>
              ) : null}

              <Row style={{ marginTop: 2 }}>
                <Button small flex icon="logo-instagram" label={t.copyPost} onPress={() => copyPost(p)} />
                <IconButton icon="create-outline" onPress={() => setEditing(p)} label={t.edit} />
                <IconButton icon="trash-outline" color={th.danger} label={t.delete}
                  onPress={() => confirm.ask(t.confirmDeletePromoTitle, t.confirmDeletePromoMsg, t.delete, () => run(() => repo.deletePromo(p.id)))} />
              </Row>
            </Card>
          );
        }}
      />
      {editing ? <PromoForm promo={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      {confirm.node}
    </Screen>
  );
}

function PromoForm({ promo, onClose }: { promo: Promo | null; onClose: () => void }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const products = useApp((s) => s.products);
  const components = useApp((s) => s.components);
  const run = useApp((s) => s.run);
  const [title, setTitle] = useState(promo?.title ?? '');
  const [desc, setDesc] = useState(promo?.description ?? '');
  const [price, setPrice] = useState(promo ? madToInput(promo.promoPrice) : '');
  const [regular, setRegular] = useState(promo?.regularOverride != null ? madToInput(promo.regularOverride) : '');
  const [prods, setProds] = useState<{ productId: number; qty: number }[]>(promo?.products ?? []);
  const [bonus, setBonus] = useState<{ componentId: number; qty: number }[]>(promo?.bonus ?? []);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const priceM = parseMad(price);
  const regularM = regular.trim() === '' ? null : parseMad(regular);
  const regularBad = regular.trim() !== '' && regularM == null;

  const save = async () => {
    setSubmitted(true);
    if (!title.trim() || priceM == null || regularBad || prods.filter((p) => p.qty > 0).length === 0) return;
    setSaving(true);
    const ok = await run(() => repo.savePromo({
      id: promo?.id, title, description: desc, promoPrice: priceM, regularOverride: regularM,
      products: prods.filter((p) => p.qty > 0), bonus: bonus.filter((b) => b.qty > 0),
    }));
    setSaving(false);
    if (ok !== undefined) onClose();
  };

  const setProdQty = (id: number, qty: number) => setProds((cur) => cur.map((x) => (x.productId === id ? { ...x, qty } : x)));
  const setBonusQty = (id: number, qty: number) => setBonus((cur) => cur.map((x) => (x.componentId === id ? { ...x, qty } : x)));

  return (
    <Sheet visible title={promo ? t.editPromo : t.newPromo} onClose={onClose} footer={<Button label={t.savePromo} icon="checkmark" loading={saving} onPress={save} />}>
      <Field label={t.promoTitleLbl} value={title} onChangeText={setTitle} autoCapitalize="words" error={submitted && !title.trim() ? t.validationRequired : null} />
      <Field label={t.promoDescLbl} value={desc} onChangeText={setDesc} multiline />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><Field label={t.promoPriceLbl} value={price} onChangeText={setPrice} keyboardType="decimal-pad" suffix={i.currency} error={submitted && priceM == null ? t.validationPositiveNumber : null} /></View>
        <View style={{ flex: 1 }}><Field label={t.promoRegularOverrideLbl} value={regular} onChangeText={setRegular} keyboardType="decimal-pad" suffix={i.currency} error={regularBad ? t.validationPositiveNumber : null} /></View>
      </Row>

      <T size={13} weight="700" style={{ marginBottom: 6 }}>{t.promoProductsLbl}</T>
      {prods.map((x) => (
        <Row key={x.productId} style={{ marginBottom: 8 }}>
          <T style={{ flex: 1 }} weight="600">{products.find((p) => p.id === x.productId)?.name ?? '?'}</T>
          <Stepper value={x.qty} onChange={(n) => (n === 0 ? setProds((c) => c.filter((y) => y.productId !== x.productId)) : setProdQty(x.productId, n))} />
        </Row>
      ))}
      {submitted && prods.length === 0 ? <T size={11} color={th.danger} style={{ marginBottom: 6 }}>{t.needItems}</T> : null}
      <Row wrap style={{ marginBottom: 16 }}>
        {products.filter((p) => !prods.some((x) => x.productId === p.id)).map((p) => <Chip key={p.id} label={`+ ${p.name}`} onPress={() => setProds((c) => [...c, { productId: p.id, qty: 1 }])} />)}
      </Row>

      <T size={13} weight="700" style={{ marginBottom: 6 }}>{t.promoBonusLbl}</T>
      {bonus.map((x) => (
        <Row key={x.componentId} style={{ marginBottom: 8 }}>
          <T style={{ flex: 1 }} weight="600">{components.find((c) => c.id === x.componentId)?.name ?? '?'}</T>
          <Stepper value={x.qty} onChange={(n) => (n === 0 ? setBonus((c) => c.filter((y) => y.componentId !== x.componentId)) : setBonusQty(x.componentId, n))} />
        </Row>
      ))}
      <Row wrap style={{ marginBottom: 8 }}>
        {components.filter((c) => !bonus.some((x) => x.componentId === c.id)).map((c) => <Chip key={c.id} label={`+ ${c.name}`} onPress={() => setBonus((cur) => [...cur, { componentId: c.id, qty: 1 }])} />)}
      </Row>
    </Sheet>
  );
}
