import React, { useState } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, type KeyboardTypeOptions, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useI18n, useTheme } from '../store/useApp';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* ───────── Text ───────── */
interface TProps { children: React.ReactNode; size?: number; weight?: '400' | '500' | '600' | '700' | '800'; color?: string; muted?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number; center?: boolean }
export function T({ children, size = 14, weight = '400', color, muted, style, numberOfLines, center }: TProps) {
  const th = useTheme();
  const { isRtl } = useI18n();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ fontSize: size, fontWeight: weight, color: color ?? (muted ? th.textMuted : th.text), textAlign: center ? 'center' : isRtl ? 'right' : 'left' }, style]}
    >
      {children}
    </Text>
  );
}

/* ───────── Surfaces ───────── */
export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const th = useTheme();
  const base: ViewStyle = { backgroundColor: th.card, borderRadius: 18, borderWidth: 1, borderColor: th.border, padding: 14 };
  if (onPress) return <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }, style]}>{children}</Pressable>;
  return <View style={[base, style]}>{children}</View>;
}

export function Row({ children, style, gap = 8, wrap }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Divider() {
  const th = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: th.border, marginVertical: 8 }} />;
}

/* ───────── Buttons ───────── */
interface BProps { label: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'outline' | 'danger' | 'soft'; small?: boolean; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; flex?: boolean }
export function Button({ label, onPress, icon, variant = 'primary', small, loading, disabled, style, flex }: BProps) {
  const th = useTheme();
  const bg = variant === 'primary' ? th.primary : variant === 'danger' ? th.danger : variant === 'soft' ? th.surfaceAlt : 'transparent';
  const fg = variant === 'primary' ? th.onPrimary : variant === 'danger' ? '#fff' : th.primary;
  const border = variant === 'outline' ? th.primary : 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        { backgroundColor: bg, borderColor: border, borderWidth: 1.5, borderRadius: 14, paddingVertical: small ? 8 : 13, paddingHorizontal: small ? 12 : 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        flex && { flex: 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 15 }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color, size = 22, bg, label }: { icon: IconName; onPress: () => void; color?: string; size?: number; bg?: string; label?: string }) {
  const th = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={({ pressed }) => [{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? 'transparent', opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={size} color={color ?? th.primary} />
    </Pressable>
  );
}

/* ───────── Chips ───────── */
export function Chip({ label, active, onPress, tone }: { label: string; active?: boolean; onPress?: () => void; tone?: 'warning' }) {
  const th = useTheme();
  const bg = active ? th.primary : tone === 'warning' ? th.warningBg : th.surfaceAlt;
  const fg = active ? th.onPrimary : tone === 'warning' ? th.warning : th.text;
  return (
    <Pressable onPress={onPress} style={{ backgroundColor: bg, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}>
      <Text style={{ color: fg, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  const { isRtl } = useI18n();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingHorizontal: 16, flexDirection: isRtl ? 'row-reverse' : 'row' }} style={{ flexGrow: 0 }}>
      {children}
    </ScrollView>
  );
}

/** Tappable order status toggle: Baking / Packed / Delivered / Paid */
export function StatusChip({ label, on, kind, onPress }: { label: string; on: boolean; kind: 'baking' | 'packed' | 'delivered' | 'paid'; onPress: () => void }) {
  const th = useTheme();
  const onBg = kind === 'baking' ? th.accent : kind === 'packed' ? th.success : kind === 'paid' ? th.primary : th.oatSafe;
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: on }}
      style={{ backgroundColor: on ? onBg : th.surfaceAlt, borderColor: on ? onBg : th.border, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {on && <Ionicons name="checkmark" size={13} color="#fff" />}
      <Text style={{ color: on ? '#fff' : th.textMuted, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
}

/* ───────── Form field ───────── */
interface FProps { label: string; value: string; onChangeText: (s: string) => void; error?: string | null; keyboardType?: KeyboardTypeOptions; multiline?: boolean; placeholder?: string; suffix?: string; autoCapitalize?: 'none' | 'sentences' | 'words'; secure?: boolean; hint?: string }
export function Field({ label, value, onChangeText, error, keyboardType, multiline, placeholder, suffix, autoCapitalize, secure, hint }: FProps) {
  const th = useTheme();
  const { isRtl } = useI18n();
  return (
    <View style={{ marginBottom: 12 }}>
      <T size={12} weight="600" muted style={{ marginBottom: 4 }}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: th.surface, borderRadius: 12, borderWidth: 1.5, borderColor: error ? th.danger : th.border, paddingHorizontal: 12 }}>
        <TextInput
          value={value} onChangeText={onChangeText} keyboardType={keyboardType} multiline={multiline}
          placeholder={placeholder} placeholderTextColor={th.textMuted + '99'} autoCapitalize={autoCapitalize}
          secureTextEntry={secure} autoCorrect={false}
          style={{ flex: 1, color: th.text, fontSize: 15, paddingVertical: 11, minHeight: multiline ? 70 : undefined, textAlign: isRtl ? 'right' : 'left', textAlignVertical: multiline ? 'top' : 'center' }}
        />
        {suffix ? <T size={13} muted>{suffix}</T> : null}
      </View>
      {error ? <T size={11} color={th.danger} style={{ marginTop: 3 }}>{error}</T> : hint ? <T size={11} muted style={{ marginTop: 3 }}>{hint}</T> : null}
    </View>
  );
}

export function SearchBox({ value, onChangeText, placeholder }: { value: string; onChangeText: (s: string) => void; placeholder: string }) {
  const th = useTheme();
  const { isRtl } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: th.surface, borderRadius: 14, borderWidth: 1, borderColor: th.border, paddingHorizontal: 12, marginHorizontal: 16 }}>
      <Ionicons name="search" size={18} color={th.textMuted} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={th.textMuted + '99'}
        style={{ flex: 1, color: th.text, fontSize: 14, paddingVertical: 11, textAlign: isRtl ? 'right' : 'left' }} />
      {value ? <Pressable onPress={() => onChangeText('')} hitSlop={8}><Ionicons name="close-circle" size={18} color={th.textMuted} /></Pressable> : null}
    </View>
  );
}

/* ───────── Stepper ───────── */
export function Stepper({ value, onChange, min = 0, max = 9999 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const th = useTheme();
  const btn = (icon: IconName, delta: number) => (
    <Pressable onPress={() => onChange(Math.min(max, Math.max(min, value + delta)))} hitSlop={6}
      style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: th.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={18} color={th.primary} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {btn('remove', -1)}
      <T size={17} weight="700" style={{ minWidth: 28 }} center>{value}</T>
      {btn('add', 1)}
    </View>
  );
}

/* ───────── Modals ───────── */
export function Sheet({ visible, title, onClose, children, footer }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const th = useTheme();
  const { isRtl } = useI18n();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: th.overlay, direction: isRtl ? 'rtl' : 'ltr' }}>
        <Pressable style={{ flex: 1 }} onPress={() => { Keyboard.dismiss(); onClose(); }} />
        <View style={{ backgroundColor: th.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '92%', paddingTop: 8 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: th.border, marginBottom: 6 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 8 }}>
            <T size={18} weight="800" style={{ flex: 1 }}>{title}</T>
            <IconButton icon="close" onPress={onClose} color={th.textMuted} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}>{children}</ScrollView>
          {footer ? <View style={{ padding: 16, paddingBottom: 22, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: th.border }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ConfirmDialog({ visible, title, message, confirmLabel, danger, onConfirm, onCancel }: { visible: boolean; title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const th = useTheme();
  const i = useI18n();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: th.overlay, justifyContent: 'center', padding: 28, direction: i.isRtl ? 'rtl' : 'ltr' }}>
        <View style={{ backgroundColor: th.bg, borderRadius: 22, padding: 20, gap: 10 }}>
          <T size={17} weight="800">{title}</T>
          <T size={14} muted>{message}</T>
          <Row style={{ marginTop: 10, justifyContent: 'flex-end' }}>
            <Button small variant="soft" label={i.t.cancel} onPress={onCancel} />
            <Button small variant={danger ? 'danger' : 'primary'} label={confirmLabel} onPress={onConfirm} />
          </Row>
        </View>
      </View>
    </Modal>
  );
}

/** Small hook so screens don't repeat dialog state. */
export function useConfirm() {
  const [state, setState] = useState<{ title: string; message: string; label: string; danger?: boolean; action: () => void } | null>(null);
  const ask = (title: string, message: string, label: string, action: () => void, danger = true) => setState({ title, message, label, action, danger });
  const node = state ? (
    <ConfirmDialog visible title={state.title} message={state.message} confirmLabel={state.label} danger={state.danger}
      onCancel={() => setState(null)} onConfirm={() => { const a = state.action; setState(null); a(); }} />
  ) : null;
  return { ask, node };
}

/* ───────── Feedback ───────── */
export function Empty({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  const th = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: 36, gap: 8 }}>
      <Ionicons name={icon} size={46} color={th.oatSafe} />
      <T size={15} weight="700" center>{title}</T>
      {hint ? <T size={13} muted center>{hint}</T> : null}
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  const th = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: th.bg }}>
      <ActivityIndicator size="large" color={th.primary} />
      {label ? <T muted>{label}</T> : null}
    </View>
  );
}

export function Badge({ count }: { count: number }) {
  const th = useTheme();
  if (count <= 0) return null;
  return (
    <View style={{ minWidth: 18, height: 18, borderRadius: 9, backgroundColor: th.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{count}</Text>
    </View>
  );
}

export function Pill({ text, tone }: { text: string; tone: 'ok' | 'warn' | 'bad' | 'neutral' }) {
  const th = useTheme();
  const map = { ok: [th.successBg, th.success], warn: [th.warningBg, th.warning], bad: [th.dangerBg, th.danger], neutral: [th.surfaceAlt, th.textMuted] } as const;
  const [bg, fg] = map[tone];
  return <View style={{ backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 }}><Text style={{ color: fg, fontSize: 11, fontWeight: '700' }}>{text}</Text></View>;
}
