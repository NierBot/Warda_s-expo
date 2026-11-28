import React from 'react';
import { ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Card, Row, T } from '../components/ui';
import { useI18n, useTheme } from '../store/useApp';

export default function MoreScreen({ navigation }: { navigation: any }) {
  const th = useTheme();
  const { t, isRtl } = useI18n();
  const items: { icon: keyof typeof Ionicons.glyphMap; label: string; sub: string; to: string }[] = [
    { icon: 'calculator-outline', label: t.navPacks, sub: t.subPacks, to: 'Packs' },
    { icon: 'gift-outline', label: t.navPromos, sub: t.subPromos, to: 'Promos' },
    { icon: 'swap-vertical', label: t.menuStockHistory, sub: t.stockHistoryTitle, to: 'StockHistory' },
    { icon: 'settings-outline', label: t.settings, sub: `${t.language} · ${t.appPrefs} · ${t.backupExport}`, to: 'Settings' },
  ];
  return (
    <Screen title={t.navMore} subtitle={t.moreTools} icon="grid-outline">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
        {items.map((it) => (
          <Card key={it.to} onPress={() => navigation.navigate(it.to)}>
            <Row gap={14}>
              <Ionicons name={it.icon} size={26} color={th.primary} />
              <T size={15} weight="700" style={{ flex: 1 }}>{it.label}</T>
              <Ionicons name={isRtl ? 'chevron-back' : 'chevron-forward'} size={18} color={th.textMuted} />
            </Row>
            <T size={12} muted style={{ marginTop: 2, marginStart: 40 }}>{it.sub}</T>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
