import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, LineChart } from '../components/Screen';
import { Card, Pill, Row, T } from '../components/ui';
import { useApp, useI18n, useTheme } from '../store/useApp';
import { buildLedger, dailyNet, orderFinancials, periodStart } from '../domain/calc';
import { formatMadCompact } from '../domain/money';
import { isLow } from './StockScreen';

export default function HomeScreen({ navigation }: { navigation: any }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const orders = useApp((s) => s.orders);
  const ledger = useApp((s) => s.ledger);
  const components = useApp((s) => s.components);

  const stats = useMemo(() => {
    const todayStart = periodStart('today');
    const fin = orders.map(orderFinancials);
    return {
      today: orders.filter((o) => o.createdAt >= todayStart).length,
      revenue: fin.reduce((s, f) => s + f.clientPays, 0),
      net: fin.reduce((s, f) => s + f.net, 0) + ledger.reduce((s, e) => s + e.revenue - e.cost, 0),
      low: components.filter(isLow).length,
      trend: dailyNet(buildLedger(orders, ledger, 'all'), 7),
    };
  }, [orders, ledger, components]);

  const tile = (icon: keyof typeof Ionicons.glyphMap, value: string, label: string, onPress?: () => void, warn?: boolean) => (
    <Card onPress={onPress} style={{ flex: 1, gap: 6, backgroundColor: warn ? th.dangerBg : th.card }}>
      <Ionicons name={icon} size={24} color={warn ? th.danger : th.primary} />
      <T size={22} weight="800" color={warn ? th.danger : th.text}>{value}</T>
      <T size={12} muted>{label}</T>
    </Card>
  );

  return (
    <Screen title={t.hello} subtitle={t.overview} icon="leaf">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Row>{tile('cube-outline', String(stats.today), t.todaysOrders, () => navigation.navigate('Orders'))}{tile('cash-outline', `${formatMadCompact(stats.revenue)}`, `${t.totalRevenue} (${i.currency})`)}</Row>
        <Row>{tile('trending-up', `${formatMadCompact(stats.net)}`, `${t.netProfitKpi} (${i.currency})`, () => navigation.navigate('Ledger'))}{tile('warning-outline', String(stats.low), t.lowStockAlerts, () => navigation.navigate('Stock'), stats.low > 0)}</Row>

        <Card style={{ gap: 6 }}>
          <T size={14} weight="800">{t.profitTrend}</T>
          <LineChart data={stats.trend.map((d) => d.net / 1000)} labels={stats.trend.map((d) => i.weekday(d.label))} />
        </Card>

        <Row>
          <T size={16} weight="800" style={{ flex: 1 }}>{t.recentOrders}</T>
          <Pressable onPress={() => navigation.navigate('Orders')}><T size={13} weight="700" color={th.primary}>{t.seeAll}</T></Pressable>
        </Row>
        <Card style={{ gap: 12 }}>
          {orders.slice(0, 4).map((o) => {
            const done = o.delivered && o.paid;
            return (
              <Row key={o.id}>
                <View style={{ flex: 1 }}>
                  <T size={14} weight="700">{o.code} · {o.customerName}</T>
                  <T size={11} muted numberOfLines={1}>{o.city || o.handle}</T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <T size={14} weight="800">{formatMadCompact(orderFinancials(o).clientPays)} {i.currency}</T>
                  <Pill tone={done ? 'ok' : 'warn'} text={done ? t.filterCompleted : t.filterProgress} />
                </View>
              </Row>
            );
          })}
          {orders.length === 0 ? <T muted>{t.emptyOrdersMsg}</T> : null}
        </Card>
      </ScrollView>
    </Screen>
  );
}
