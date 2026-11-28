import React, { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card, Empty, Pill, Row, T } from '../components/ui';
import { useApp, useI18n, useTheme } from '../store/useApp';
import * as repo from '../db/repo';
import type { StockMovement } from '../domain/types';

export default function StockHistoryScreen({ navigation }: { navigation: any }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const [rows, setRows] = useState<StockMovement[] | null>(null);
  const components = useApp((s) => s.components); // reload when stock changes
  const orders = useApp((s) => s.orders);

  useEffect(() => { repo.listMovements(300).then(setRows).catch(() => setRows([])); }, [components, orders]);

  return (
    <Screen title={t.stockHistoryTitle} onBack={navigation.goBack}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }}
        ListEmptyComponent={rows ? <Empty icon="time-outline" title={t.noMovementsMsg} /> : <T muted center>{t.loading}</T>}
        renderItem={({ item: m }) => {
          const code = m.orderId != null ? orders.find((o) => o.id === m.orderId)?.code : null;
          return (
            <Card style={{ padding: 12 }}>
              <Row>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={14} weight="700">{m.name}</T>
                  <Row gap={6}><Pill tone="neutral" text={i.reasonLabel(m.reason)} />{code ? <T size={11} muted>{code}</T> : null}</Row>
                  <T size={10} muted>{i.relativeTime(m.createdAt)}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T size={16} weight="800" color={m.delta >= 0 ? th.success : th.danger}>{m.delta > 0 ? '+' : ''}{i.qty(m.delta, m.unit)}</T>
                  <T size={11} muted>→ {i.qty(m.balanceAfter, m.unit)}</T>
                </View>
              </Row>
            </Card>
          );
        }}
      />
    </Screen>
  );
}
