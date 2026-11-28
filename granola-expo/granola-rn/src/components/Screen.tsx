import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { IconButton, T, type IconName } from './ui';
import { useI18n, useTheme } from '../store/useApp';

interface Props {
  title: string;
  subtitle?: string;
  icon?: IconName;
  onBack?: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function Screen({ title, subtitle, icon, onBack, actions, children }: Props) {
  const th = useTheme();
  const { isRtl } = useI18n();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: th.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
        {onBack ? (
          <IconButton icon={isRtl ? 'arrow-forward' : 'arrow-back'} onPress={onBack} color={th.text} />
        ) : icon ? (
          <Ionicons name={icon} size={26} color={th.primary} />
        ) : null}
        <View style={{ flex: 1 }}>
          <T size={21} weight="800">{title}</T>
          {subtitle ? <T size={12} muted>{subtitle}</T> : null}
        </View>
        {actions}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </SafeAreaView>
  );
}

/** Light-weight 7-day profit line chart drawn with react-native-svg. */
export function LineChart({ data, labels, height = 130 }: { data: number[]; labels: string[]; height?: number }) {
  const th = useTheme();
  const [w, setW] = React.useState(0);
  const pad = { l: 8, r: 8, t: 14, b: 22 };
  const max = Math.max(1, ...data);
  const min = Math.min(0, ...data);
  const span = max - min || 1;
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i * (w - pad.l - pad.r)) / (data.length - 1));
  const y = (v: number) => pad.t + ((max - v) / span) * (height - pad.t - pad.b);
  const line = data.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1).toFixed(1)},${y(min)} L${x(0).toFixed(1)},${y(min)} Z`;
  const peak = data.indexOf(Math.max(...data));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, direction: 'ltr' }}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Line x1={pad.l} x2={w - pad.r} y1={y(0)} y2={y(0)} stroke={th.border} strokeWidth={StyleSheet.hairlineWidth * 2} />
          <Path d={area} fill={th.oatSafe} opacity={0.22} />
          <Path d={line} stroke={th.primary} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {data.map((v, i) => <Circle key={i} cx={x(i)} cy={y(v)} r={i === peak ? 5 : 3} fill={th.primary} />)}
          {labels.map((l, i) => (
            <SvgText key={i} x={x(i)} y={height - 5} fontSize={10} fill={th.textMuted} textAnchor="middle">{l}</SvgText>
          ))}
        </Svg>
      )}
    </View>
  );
}
