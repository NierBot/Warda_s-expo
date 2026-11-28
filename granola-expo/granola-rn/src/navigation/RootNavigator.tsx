import React from 'react';
import { NavigationContainer, DefaultTheme, type Theme as NavTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useApp, useI18n, useTheme } from '../store/useApp';
import HomeScreen from '../screens/HomeScreen';
import OrdersScreen from '../screens/OrdersScreen';
import LedgerScreen from '../screens/LedgerScreen';
import StockScreen, { isLow } from '../screens/StockScreen';
import MoreScreen from '../screens/MoreScreen';
import PacksScreen from '../screens/PacksScreen';
import PromosScreen from '../screens/PromosScreen';
import SettingsScreen from '../screens/SettingsScreen';
import StockHistoryScreen from '../screens/StockHistoryScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, [IconName, IconName]> = {
  Home: ['home', 'home-outline'],
  Orders: ['clipboard', 'clipboard-outline'],
  Ledger: ['stats-chart', 'stats-chart-outline'],
  Stock: ['cube', 'cube-outline'],
  More: ['ellipsis-horizontal-circle', 'ellipsis-horizontal-circle-outline'],
};

function Tabs() {
  const th = useTheme();
  const { t } = useI18n();
  const lowCount = useApp((s) => s.components.filter(isLow).length);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: th.primary,
        tabBarInactiveTintColor: th.textMuted,
        tabBarStyle: { backgroundColor: th.surface, borderTopColor: th.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ focused, color, size }) => <Ionicons name={ICONS[route.name][focused ? 0 : 1]} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t.navHome }} />
      <Tab.Screen name="Orders" component={OrdersScreen} options={{ title: t.navOrders }} />
      <Tab.Screen name="Ledger" component={LedgerScreen} options={{ title: t.navLedger }} />
      <Tab.Screen name="Stock" component={StockScreen} options={{ title: t.navStock, tabBarBadge: lowCount > 0 ? lowCount : undefined, tabBarBadgeStyle: { backgroundColor: th.danger } }} />
      <Tab.Screen name="More" component={MoreScreen} options={{ title: t.navMore }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const th = useTheme();
  const { isRtl } = useI18n();
  const navTheme: NavTheme = {
    ...DefaultTheme,
    dark: th.dark,
    colors: { ...DefaultTheme.colors, primary: th.primary, background: th.bg, card: th.surface, text: th.text, border: th.border, notification: th.danger },
  };
  return (
    <NavigationContainer theme={navTheme} direction={isRtl ? 'rtl' : 'ltr'}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: th.bg } }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Packs" component={PacksScreen as any} />
        <Stack.Screen name="Promos" component={PromosScreen as any} />
        <Stack.Screen name="StockHistory" component={StockHistoryScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
