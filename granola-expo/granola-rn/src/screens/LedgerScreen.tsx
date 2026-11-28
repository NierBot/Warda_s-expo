import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, Card, Chip, ChipRow, Empty, Field, IconButton, Pill, Row, Sheet, T, useConfirm } from '../components/ui';
import { useApp, useI18n, useTheme } from '../store/useApp';
import * as repo from '../db/repo';
import { buildLedger, ledgerTotals, type LedgerRow } from '../domain/calc';
import { formatMadCompact, madToInput, parseMad } from '../domain/money';
import type { Period } from '../domain/types';

export default function LedgerScreen() {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const orders = useApp((s) => s.orders);
  const ledger = useApp((s) => s.ledger);
  const run = useApp((s) => s.run);
  const [period, setPeriod] = useState<Period>('7d');
  const [editing, setEditing] = useState<LedgerRow | 'new' | null>(null);
  const confirm = useConfirm();

  const rows = useMemo(() => buildLedger(orders, ledger, period), [orders, ledger, period]);
  const totals = useMemo(() => ledgerTotals(rows), [rows]);
  const periods: [Period, string][] = [['today', t.pToday], ['7d', t.p7d], ['30d', t.p30d], ['all', t.pAll]];

  const kpi = (label: string, value: number, icon: keyof typeof Ionicons.glyphMap, tint: string, bg: string, plus = false) => (
    <Card style={{ flex: 1, backgroundColor: bg, gap: 4 }}>
      <Row gap={6}><Ionicons name={icon} size={16} color={tint} /><T size={11} weight="600" muted numberOfLines={1} style={{ flex: 1 }}>{label}</T></Row>
      <T size={18} weight="800" color={value < 0 ? th.danger : th.text}>{formatMadCompact(value, plus)} {i.currency}</T>
    </Card>
  );

  const rowTitleIcon = (r: LedgerRow) => (r.kind === 'ORDER' ? 'cart-outline' : r.kind === 'MANUAL_EXPENSE' ? 'megaphone-outline' : 'add-circle-outline');

  return (
    <Screen title={t.navLedger} subtitle={t.subLedger} icon="stats-chart"
      actions={<IconButton icon="add" onPress={() => setEditing('new')} bg={th.primary} color={th.onPrimary} label={t.addEntry} />}>
      <View><ChipRow>{periods.map(([k, l]) => <Chip key={k} label={l} active={period === k} onPress={() => setPeriod(k)} />)}</ChipRow></View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Row>{kpi(t.kpiCollected, totals.collected, 'checkmark-circle', th.success, th.successBg)}{kpi(t.kpiPending, totals.pending, 'time-outline', th.warning, th.warningBg)}</Row>
        <Row>{kpi(t.kpiRevenue, totals.revenue, 'cash-outline', th.primary, th.card)}{kpi(t.kpiCosts, totals.costs, 'wallet-outline', th.primary, th.card)}</Row>

        <Row style={{ marginTop: 4 }}>
          <T size={16} weight="800" style={{ flex: 1 }}>{t.tableTitle}</T>
          <T size={12} muted>{rows.length} {t.entriesCountLabel}</T>
        </Row>

        {rows.length === 0 ? <Empty icon="document-text-outline" title={t.emptyLedgerMsg} /> : (
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <Row style={{ backgroundColor: th.surfaceAlt, paddingHorizontal: 12, paddingVertical: 8 }}>
              <T size={11} weight="700" muted style={{ flex: 2.2 }}>{t.colItem}</T>
              <T size={11} weight="700" muted style={{ flex: 1 }} center>{t.colRev}</T>
              <T size={11} weight="700" muted style={{ flex: 1 }} center>{t.colCost}</T>
              <T size={11} weight="700" muted style={{ flex: 1.1 }} center>{t.colNet}</T>
            </Row>
            {rows.map((r, n) => (
              <View key={r.key} style={{ borderTopWidth: n === 0 ? 0 : 0.5, borderTopColor: th.border, paddingHorizontal: 12, paddingVertical: 10 }}>
                <Row>
                  <View style={{ flex: 2.2, gap: 3 }}>
                    <Row gap={6}><Ionicons name={rowTitleIcon(r)} size={15} color={th.primary} /><T size={13} weight="600" numberOfLines={1} style={{ flex: 1 }}>{r.title}</T></Row>
                    <Row gap={6}>
                      <T size={10} muted>{i.relativeTime(r.createdAt)}</T>
                      {r.kind === 'ORDER' ? <Pill tone={r.paid ? 'ok' : 'warn'} text={r.paid ? t.paid : t.unpaid} /> : <Pill tone="neutral" text={t.manual} />}
                    </Row>
                  </View>
                  <T size={12} style={{ flex: 1 }} center>{formatMadCompact(r.revenue)}</T>
                  <T size={12} style={{ flex: 1 }} center>{formatMadCompact(r.cost)}</T>
                  <T size={12} weight="800" style={{ flex: 1.1 }} center color={r.net >= 0 ? th.success : th.danger}>{formatMadCompact(r.net, true)}</T>
                </Row>
                {r.kind !== 'ORDER' ? (
                  <Row style={{ justifyContent: 'flex-end', marginTop: 2 }} gap={0}>
                    <IconButton icon="create-outline" size={18} onPress={() => setEditing(r)} label={t.edit} />
                    <IconButton icon="trash-outline" size={18} color={th.danger} label={t.delete}
                      onPress={() => confirm.ask(t.confirmDeleteEntryTitle, t.confirmDeleteEntryMsg, t.delete, () => run(() => repo.deleteLedgerEntry(r.sourceId)))} />
                  </Row>
                ) : null}
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
      {editing ? <EntryEditor row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      {confirm.node}
    </Screen>
  );
}

function EntryEditor({ row, onClose }: { row: LedgerRow | null; onClose: () => void }) {
  const i = useI18n();
  const { t } = i;
  const run = useApp((s) => s.run);
  const [kind, setKind] = useState<'MANUAL_INCOME' | 'MANUAL_EXPENSE'>(row ? (row.kind as 'MANUAL_INCOME' | 'MANUAL_EXPENSE') : 'MANUAL_EXPENSE');
  const [title, setTitle] = useState(row?.title ?? '');
  const [amount, setAmount] = useState(row ? madToInput(row.kind === 'MANUAL_INCOME' ? row.revenue : row.cost) : '');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const amountM = parseMad(amount);

  const save = async () => {
    setSubmitted(true);
    if (!title.trim() || amountM == null || amountM <= 0) return;
    setSaving(true);
    const ok = await run(() => repo.saveLedgerEntry({ id: row?.sourceId, kind, title, amount: amountM }));
    setSaving(false);
    if (ok !== undefined) onClose();
  };

  return (
    <Sheet visible title={t.manualEntryTitle} onClose={onClose} footer={<Button label={t.saveEntry} icon="checkmark" loading={saving} onPress={save} />}>
      <T size={12} weight="600" muted style={{ marginBottom: 6 }}>{t.entryType}</T>
      <Row style={{ marginBottom: 14 }}>
        <Chip label={t.expense} active={kind === 'MANUAL_EXPENSE'} onPress={() => setKind('MANUAL_EXPENSE')} />
        <Chip label={t.extraIncome} active={kind === 'MANUAL_INCOME'} onPress={() => setKind('MANUAL_INCOME')} />
      </Row>
      <Field label={t.description} value={title} onChangeText={setTitle} error={submitted && !title.trim() ? t.validationRequired : null} />
      <Field label={t.amountMad} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" suffix={i.currency}
        error={submitted && (amountM == null || amountM <= 0) ? t.validationPositiveNumber : null} />
    </Sheet>
  );
}
