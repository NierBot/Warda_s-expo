import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, Card, Divider, Field, Row, Sheet, T, useConfirm } from '../components/ui';
import { useApp, useI18n, useTheme } from '../store/useApp';
import { LANGUAGES } from '../i18n';
import * as repo from '../db/repo';
import * as cloud from '../cloud/supabase';

export default function SettingsScreen({ navigation }: { navigation: any }) {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const settings = useApp((s) => s.settings);
  const setLang = useApp((s) => s.setLang);
  const setDark = useApp((s) => s.setDark);
  const run = useApp((s) => s.run);
  const say = useApp((s) => s.say);
  const confirm = useConfirm();
  const [importing, setImporting] = useState(false);
  const [pasted, setPasted] = useState('');

  const exportBackup = async () => {
    try { await Share.share({ message: await repo.exportAll(), title: 'granola-backup.json' }); } catch (e: any) { say(String(e?.message ?? e), 'error'); }
  };
  const importBackup = async () => {
    const ok = await run(() => repo.importAll(pasted));
    if (ok !== undefined) { say(t.importDone); setImporting(false); setPasted(''); }
  };

  return (
    <Screen title={t.settings} icon={undefined} onBack={navigation.goBack}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }}>
        <T size={13} weight="800" muted>{t.language}</T>
        <Card style={{ padding: 4 }}>
          {LANGUAGES.map((l, n) => (
            <Pressable key={l.code} onPress={() => setLang(l.code)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: n ? 0.5 : 0, borderTopColor: th.border }}>
              <T size={22}>{l.flag}</T>
              <T size={15} weight="600" style={{ flex: 1 }}>{l.label}</T>
              <Ionicons name={settings.lang === l.code ? 'radio-button-on' : 'radio-button-off'} size={22} color={th.primary} />
            </Pressable>
          ))}
        </Card>

        <T size={13} weight="800" muted>{t.appPrefs}</T>
        <Card style={{ gap: 4 }}>
          <Row>
            <T size={15} weight="600" style={{ flex: 1 }}>{t.menuDarkTheme}</T>
            <Switch value={settings.dark} onValueChange={setDark} trackColor={{ true: th.primary, false: th.border }} thumbColor={th.card} />
          </Row>
          <Divider />
          <Button variant="outline" icon="sparkles-outline" label={t.menuRestoreSampleData}
            onPress={() => confirm.ask(t.menuRestoreSampleData, t.confirmClearDataMsg, t.yesProceed, async () => { if ((await run(() => repo.loadSampleData())) !== undefined) say(t.sampleDataRestoredMsg); }, false)} />
          <View style={{ height: 8 }} />
          <Button variant="danger" icon="trash-outline" label={t.menuClearSampleData}
            onPress={() => confirm.ask(t.confirmClearDataTitle, t.confirmClearDataMsg, t.delete, async () => { if ((await run(() => repo.clearAllData())) !== undefined) say(t.dataClearedMsg); })} />
        </Card>

        <T size={13} weight="800" muted>{t.backupExport}</T>
        <Card style={{ gap: 8 }}>
          <Button variant="outline" icon="share-outline" label={t.exportJson} onPress={exportBackup} />
          <Button variant="outline" icon="download-outline" label={t.importJson} onPress={() => setImporting(true)} />
        </Card>

        <CloudCard />

        <T size={13} weight="800" muted>{t.about}</T>
        <Card style={{ gap: 4 }}>
          <T size={15} weight="800">Warda's Crunshy Granola</T>
          <T size={12} muted>{t.dailyAssistant}</T>
          <T size={12} muted>{t.version} 1.0.0</T>
          <T size={12} muted>{t.madeWith}</T>
        </Card>
      </ScrollView>

      <Sheet visible={importing} title={t.importJson} onClose={() => setImporting(false)} footer={<Button label={t.yesProceed} onPress={() => confirm.ask(t.importJson, t.cloudConfirmRestore, t.yesProceed, importBackup, false)} disabled={!pasted.trim()} />}>
        <Field label={t.importHint} value={pasted} onChangeText={setPasted} multiline autoCapitalize="none" />
      </Sheet>
      {confirm.node}
    </Screen>
  );
}

/** Optional Supabase backup. Hidden behind a hint when keys are not configured. */
function CloudCard() {
  const th = useTheme();
  const i = useI18n();
  const { t } = i;
  const run = useApp((s) => s.run);
  const say = useApp((s) => s.say);
  const confirm = useConfirm();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => { cloud.currentEmail().then(setUser).catch(() => {}); }, []);

  const guard = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e: any) { say(String(e?.message ?? t.errorGeneric), 'error'); } finally { setBusy(false); }
  };

  if (!cloud.cloudConfigured) {
    return (
      <>
        <T size={13} weight="800" muted>{t.cloud}</T>
        <Card><T size={13} muted>{t.cloudOff}</T></Card>
      </>
    );
  }

  return (
    <>
      <T size={13} weight="800" muted>{t.cloud}</T>
      <Card style={{ gap: 8 }}>
        {user ? (
          <>
            <T size={13} muted>{t.signedInAs} <T size={13} weight="700">{user}</T></T>
            {last ? <T size={12} muted>{t.lastBackup}: {new Date(last).toLocaleString()}</T> : null}
            <Button icon="cloud-upload-outline" label={t.backupNow} loading={busy}
              onPress={() => guard(async () => { setLast(await cloud.pushBackup(await repo.exportAll())); say(t.cloudBackedUp); })} />
            <Button variant="outline" icon="cloud-download-outline" label={t.restoreCloud} disabled={busy}
              onPress={() => confirm.ask(t.restoreCloud, t.cloudConfirmRestore, t.yesProceed, () => guard(async () => {
                const json = await cloud.pullBackup();
                if (!json) return say(t.cloudEmpty, 'error');
                await run(() => repo.importAll(json));
                say(t.cloudRestored);
              }), false)} />
            <Button variant="soft" small label={t.signOut} onPress={() => guard(async () => { await cloud.signOut(); setUser(null); })} />
          </>
        ) : (
          <>
            <Field label={t.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <Field label={t.password} value={password} onChangeText={setPassword} secure autoCapitalize="none" />
            <Row>
              <Button flex label={t.signIn} loading={busy} onPress={() => guard(async () => { await cloud.signIn(email, password); setUser(await cloud.currentEmail()); })} />
              <Button flex variant="outline" label={t.signUp} disabled={busy}
                onPress={() => guard(async () => { const r = await cloud.signUp(email, password); if (r.needsConfirmation) say('✉️ ' + t.email); else setUser(await cloud.currentEmail()); })} />
            </Row>
          </>
        )}
      </Card>
      {confirm.node}
    </>
  );
}
