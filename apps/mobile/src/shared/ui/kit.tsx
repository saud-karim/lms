import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { UseQueryResult } from '@tanstack/react-query';
import { errorMessage } from '../api/client';
import { fonts, useTheme, type Palette } from './theme';

type TxtVariant = 'display' | 'title' | 'body' | 'bold' | 'muted' | 'small';
export function Txt({ v = 'body', color, style, children, numberOfLines }: {
  v?: TxtVariant; color?: string; style?: TextStyle; children: ReactNode; numberOfLines?: number;
}) {
  const { c } = useTheme();
  const base: Record<TxtVariant, TextStyle> = {
    display: { fontFamily: fonts.display, fontSize: 26, lineHeight: 38, color: c.text },
    title: { fontFamily: fonts.display, fontSize: 18, lineHeight: 28, color: c.text },
    body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: c.text },
    bold: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 24, color: c.text },
    muted: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20, color: c.muted },
    small: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 18, color: c.muted },
  };
  return <Text numberOfLines={numberOfLines} style={[base[v], { textAlign: 'left', writingDirection: 'rtl' }, color ? { color } : null, style]}>{children}</Text>;
}

/** Scrollable screen with pull-to-refresh. */
export function Screen({ children, onRefresh, title, subtitle, scroll = true, padded = true }: {
  children: ReactNode; onRefresh?: () => Promise<unknown>; title?: string; subtitle?: string; scroll?: boolean; padded?: boolean;
}) {
  const { c } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const header = title ? (
    <View style={{ marginBottom: 14 }}>
      <Txt v="display">{title}</Txt>
      {subtitle ? <Txt v="muted">{subtitle}</Txt> : null}
    </View>
  ) : null;
  const pad: ViewStyle = padded ? { padding: 16, paddingBottom: 40 } : {};
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.page }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={pad}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? (
            <RefreshControl
              tintColor={c.royal} colors={[c.royal]} refreshing={refreshing}
              onRefresh={async () => { setRefreshing(true); try { await onRefresh(); } finally { setRefreshing(false); } }}
            />
          ) : undefined}
        >
          {header}{children}
        </ScrollView>
      ) : <View style={[{ flex: 1 }, pad]}>{header}{children}</View>}
    </SafeAreaView>
  );
}

export function Card({ children, style, onPress, tone = 'surface' }: {
  children: ReactNode; style?: ViewStyle; onPress?: () => void; tone?: 'surface' | 'night' | 'royal' | 'saffron';
}) {
  const { c } = useTheme();
  const bg = { surface: c.surface, night: c.night, royal: c.royal, saffron: c.saffron }[tone];
  const s: ViewStyle = { backgroundColor: bg, borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: tone === 'surface' ? 1 : 0, borderColor: c.line };
  if (!onPress) return <View style={[s, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s, style, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: ViewStyle; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Button({ label, onPress, kind = 'primary', loading, disabled, style }: {
  label: string; onPress: () => void; kind?: 'primary' | 'accent' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const { c } = useTheme();
  const map = {
    primary: { bg: c.royal, fg: c.onRoyal },
    accent: { bg: c.saffron, fg: c.onSaffron },
    ghost: { bg: c.sunken, fg: c.text },
    danger: { bg: c.coralSoft, fg: c.coralText },
  }[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!loading }} disabled={off} onPress={onPress}
      style={({ pressed }) => [{ backgroundColor: map.bg, minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, opacity: off ? 0.55 : pressed ? 0.85 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={map.fg} /> : <Text style={{ color: map.fg, fontFamily: fonts.bodyBold, fontSize: 15 }}>{label}</Text>}
    </Pressable>
  );
}

export function Field({ label, error, ...p }: TextInputProps & { label: string; error?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      <Txt v="small" style={{ marginBottom: 6 }}>{label}</Txt>
      <TextInput
        placeholderTextColor={c.muted}
        {...p}
        style={[{
          backgroundColor: c.surface, borderWidth: 1, borderColor: error ? c.coral : c.line2, borderRadius: 14, minHeight: 50,
          paddingHorizontal: 14, color: c.text, fontFamily: fonts.body, fontSize: 15, textAlign: 'left', /* "left" = start edge under forced RTL */
        }, p.style]}
      />
      {error ? <Txt v="muted" color={c.coralText} style={{ marginTop: 4 }}>{error}</Txt> : null}
    </View>
  );
}

export function Badge({ label, tone = 'royal' }: { label: string; tone?: 'royal' | 'mint' | 'coral' | 'saffron' | 'muted' }) {
  const { c } = useTheme();
  const map: Record<string, [string, string]> = {
    royal: [c.royalSoft, c.royalInk], mint: [c.mintSoft, c.mintText], coral: [c.coralSoft, c.coralText],
    saffron: [c.saffronSoft, c.text], muted: [c.sunken, c.muted],
  };
  const [bg, fg] = map[tone]!;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontFamily: fonts.bodyBold, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export function Progress({ value, color }: { value: number; color?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 8, borderRadius: 8, backgroundColor: c.sunken, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: '100%', backgroundColor: color ?? c.mint, borderRadius: 8 }} />
    </View>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: keyof Palette }) {
  const { c } = useTheme();
  return (
    <Card style={{ flex: 1, marginBottom: 0 }}>
      <Txt v="muted">{label}</Txt>
      <Txt v="title" color={tone ? c[tone] : undefined}>{value}</Txt>
    </Card>
  );
}

export function SectionTitle({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 10, marginBottom: 8 }}>
      <Txt v="title">{children}</Txt>
      {action}
    </Row>
  );
}

export function Loading() {
  const { c } = useTheme();
  return (
    <View style={styles.center} accessibilityLabel="بيحمّل">
      <ActivityIndicator size="large" color={c.royal} />
      <Txt v="muted" style={{ marginTop: 10 }}>ثواني بنجهّز لك الصفحة…</Txt>
    </View>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.center}>
      <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: c.saffronSoft, marginBottom: 12, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 28 }}>✦</Text>
      </View>
      <Txt v="bold" style={{ textAlign: 'center' }}>{title}</Txt>
      {hint ? <Txt v="muted" style={{ textAlign: 'center' }}>{hint}</Txt> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.center} accessibilityRole="alert">
      <Txt v="bold" color={c.coralText} style={{ textAlign: 'center' }}>{errorMessage(error)}</Txt>
      {onRetry ? <Button label="جرّب تاني" kind="ghost" onPress={onRetry} style={{ marginTop: 12 }} /> : null}
    </View>
  );
}

/** Loading / error / empty / data for one query. */
export function QueryView<T>({ q, isEmpty, empty, children }: {
  q: UseQueryResult<T>; isEmpty?: (d: T) => boolean; empty?: { title: string; hint?: string }; children: (d: T) => ReactNode;
}) {
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (isEmpty?.(q.data)) return <Empty title={empty?.title ?? 'مفيش حاجة هنا لسه'} hint={empty?.hint} />;
  return <>{children(q.data)}</>;
}

export function ListItem({ title, subtitle, right, onPress }: { title: string; subtitle?: string; right?: ReactNode; onPress?: () => void }) {
  return (
    <Card onPress={onPress} style={{ paddingVertical: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Txt v="bold" numberOfLines={1}>{title}</Txt>
          {subtitle ? <Txt v="muted" numberOfLines={2}>{subtitle}</Txt> : null}
        </View>
        {right}
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 24 } });
