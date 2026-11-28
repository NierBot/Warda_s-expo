import React, { useEffect } from 'react';
import { I18nManager, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RootNavigator from './navigation/RootNavigator';
import { Loading, T } from './components/ui';
import { useApp, useI18n, useTheme } from './store/useApp';

// Allow RTL; the actual direction is applied per-render through the root `direction` style,
// so switching to Arabic is instant and needs no app restart.
I18nManager.allowRTL(true);

function Toast() {
  const toast = useApp((s) => s.toast);
  const th = useTheme();
  if (!toast) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 96, alignItems: 'center' }}>
      <View style={{ backgroundColor: toast.kind === 'error' ? th.danger : th.primary, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 22, maxWidth: '100%' }}>
        <T size={13} weight="700" color={toast.kind === 'error' ? '#fff' : th.onPrimary} center>{toast.msg}</T>
      </View>
    </View>
  );
}

export default function App() {
  const ready = useApp((s) => s.ready);
  const error = useApp((s) => s.error);
  const init = useApp((s) => s.init);
  const th = useTheme();
  const { isRtl, t } = useI18n();

  useEffect(() => { init(); }, [init]);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: th.bg, direction: isRtl ? 'rtl' : 'ltr' }}>
        <StatusBar style={th.dark ? 'light' : 'dark'} />
        {!ready ? <Loading label={t.loading} /> : error ? (
          <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}><T size={16} weight="800" color={th.danger}>{t.errorGeneric}</T><T muted>{error}</T></View>
        ) : (
          <>
            <RootNavigator />
            <Toast />
          </>
        )}
      </View>
    </SafeAreaProvider>
  );
}
