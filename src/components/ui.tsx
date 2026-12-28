import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { fonts, useTheme } from '../theme';
import { WHITE, WINE } from '../theme/colors';

type T = TextProps & { style?: StyleProp<TextStyle>; center?: boolean };

/** Respect the phone's text-size setting, but only so far that the layout still holds. */
export const FONT_CAP = 1.15;

/** True on short or narrow screens: an iPhone SE, a 14 held small, the outside of a foldable. */
export function useCompact() {
  const { width, height } = useWindowDimensions();
  return height < 720 || width < 380;
}

export function H1({ style, center, ...p }: T) {
  const t = useTheme();
  const compact = useCompact();
  return <Text maxFontSizeMultiplier={FONT_CAP} accessibilityRole="header" {...p} style={[styles.h1, compact && styles.h1Compact, { color: t.text }, center && styles.center, style]} />;
}
export function H2({ style, center, ...p }: T) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={FONT_CAP} {...p} style={[styles.h2, { color: t.text }, center && styles.center, style]} />;
}
export function Body({ style, center, ...p }: T) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={FONT_CAP} {...p} style={[styles.body, { color: t.text }, center && styles.center, style]} />;
}
export function Strong({ style, ...p }: T) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={FONT_CAP} {...p} style={[styles.strong, { color: t.text }, style]} />;
}
export function Caps({ style, center, ...p }: T) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={FONT_CAP} {...p} style={[styles.caps, { color: t.dim }, center && styles.center, style]} />;
}
export function Fine({ style, center, ...p }: T) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={FONT_CAP} {...p} style={[styles.fine, { color: t.dim }, center && styles.center, style]} />;
}

/** A full screen with the theme's background and safe areas. */
export function Screen({
  children,
  scroll,
  edges = ['top', 'bottom'],
  style,
  spread = true,
  fit,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  /** Push the first and last blocks to the top and bottom, like the designs. */
  spread?: boolean;
  /** For a page that isn't a scroller: lets it scroll only when the phone is too short to show it all. */
  fit?: boolean;
}) {
  const t = useTheme();
  const inner = [styles.screen, spread && !scroll && styles.spread, style];
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.mode === 'day' ? 'dark' : 'light'} />
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.screen, styles.scroll, style]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
          {children}
        </ScrollView>
      ) : fit ? (
        <ScrollView
          contentContainerStyle={[styles.screen, { flex: 0, flexGrow: 1, gap: 20 }, spread && styles.spread, style]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={inner}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** The small row at the top of a screen: a label on the left, something on the right. A long label is cut short, never pushed off the screen. */
export function TopBar({ left, right }: { left?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={styles.bar}>
      {typeof left === 'string' ? <Caps numberOfLines={1} style={styles.barText}>{left}</Caps> : (left ?? <View />)}
      {typeof right === 'string' ? <Caps numberOfLines={1} style={styles.barText}>{right}</Caps> : (right ?? <View />)}
    </View>
  );
}

export function Stack({ children, gap = 12, style, center }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle>; center?: boolean }) {
  return <View style={[{ gap }, center && { alignItems: 'center' }, style]}>{children}</View>;
}
export function Row({ children, gap = 10, style, wrap }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>;
}

type Press = { label: string; onPress: () => void; disabled?: boolean; accessibilityLabel?: string; accessibilityHint?: string };

/** The one main action on a screen. */
export function Cta({ label, onPress, disabled, tone = 'wine' }: Press & { tone?: 'wine' | 'inverse' | 'white' | 'ghostWhite' }) {
  const t = useTheme();
  const look =
    tone === 'inverse'
      ? { bg: t.inverseBg, fg: t.inverseText, border: t.inverseBg }
      : tone === 'white'
        ? { bg: WHITE, fg: WINE, border: WHITE }
        : tone === 'ghostWhite'
          ? { bg: 'transparent', fg: WHITE, border: WHITE }
          : { bg: WINE, fg: WHITE, border: WINE };
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.cta, { backgroundColor: look.bg, borderColor: look.border, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }]}
    >
      <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} adjustsFontSizeToFit style={[styles.ctaText, { color: look.fg }]}>{label}</Text>
    </Pressable>
  );
}

/** A quiet secondary action: a small rounded pill, never underlined text. */
export function Pill({ label, onPress, disabled, accessibilityLabel, accessibilityHint, tone, on }: Press & { tone?: 'danger'; /** For a pill that switches something on and off. */ on?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={on === undefined ? undefined : { selected: on }}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, { backgroundColor: on ? t.inverseBg : t.tint, opacity: disabled ? 0.45 : pressed ? 0.6 : 1 }]}
    >
      <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.pillText, { color: tone === 'danger' ? t.danger : on ? t.inverseText : t.text }]}>{label}</Text>
    </Pressable>
  );
}

/** A group of rows, like the iPhone's own Settings. For lists of places to go, not for actions on a page. */
export function Rows({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.rows, { backgroundColor: t.soft }]}>
      {items.map((child, i) => (
        <View key={i} style={i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line } : undefined}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** One row: a label, an optional note on the right, and an arrow when it leads somewhere. */
export function RowItem({ label, note, onPress, tone, arrow = true }: { label: string; note?: string; onPress: () => void; tone?: 'danger'; arrow?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.rowItem, pressed && { backgroundColor: t.tint }]}>
      <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} style={[styles.rowText, { color: tone === 'danger' ? t.danger : t.text }]}>{label}</Text>
      <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} style={[styles.rowNote, { color: t.dim }]}>{note ?? (arrow && tone !== 'danger' ? '›' : '')}</Text>
    </Pressable>
  );
}

/** A choice that can be on or off. */
export function Chip({ label, on, less, onPress, small, accessibilityLabel, accessibilityHint }: Press & { on?: boolean; /** Chosen, but as a no: an outline instead of a filled chip. */ less?: boolean; small?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on || !!less }}
      style={({ pressed }) => [styles.chip, small && styles.chipSmall, { backgroundColor: on ? t.inverseBg : less ? 'transparent' : t.tint, borderWidth: 1.5, borderColor: less ? t.text : 'transparent', opacity: pressed ? 0.7 : 1 }]}
    >
      <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} style={[styles.chipText, small && { fontSize: 14 }, { color: on ? t.inverseText : t.text }]}>{label}</Text>
    </Pressable>
  );
}

/** A selectable row with a price, used on the paywall. */
export function Option({ label, note, price, on, onPress }: { label: string; note?: string; price: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const fg = on ? t.inverseText : t.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.option, { borderColor: t.text, backgroundColor: on ? t.inverseBg : 'transparent' }]}
    >
      <View style={{ flex: 1 }}>
        <Text maxFontSizeMultiplier={FONT_CAP} style={[styles.strong, { color: fg }]}>{label}</Text>
        {note ? <Text maxFontSizeMultiplier={FONT_CAP} style={[styles.optionNote, { color: fg }]}>{note}</Text> : null}
      </View>
      <Text maxFontSizeMultiplier={FONT_CAP} style={[styles.strong, { color: fg }]}>{price}</Text>
    </Pressable>
  );
}

/** A soft panel that groups a few lines. */
export function Box({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.box, { backgroundColor: t.soft }, style]}>{children}</View>;
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: t.line }} />;
}

export function Stat({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color: t.text }]}>{value}</Text>
      <Fine center>{label}</Fine>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  h1: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -1.2 },
  h1Compact: { fontSize: 32, lineHeight: 34, letterSpacing: -1 },
  h2: { fontFamily: fonts.display, fontSize: 22, lineHeight: 25, letterSpacing: -0.4 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  caps: { fontFamily: fonts.semi, fontSize: 12, lineHeight: 16, letterSpacing: 1.7, textTransform: 'uppercase' },
  fine: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  screen: { flex: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 14 },
  spread: { justifyContent: 'space-between' },
  scroll: { flex: 0, flexGrow: 1, gap: 22 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36, gap: 12 },
  barText: { flexShrink: 1 },
  cta: { height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingHorizontal: 20 },
  ctaText: { fontFamily: fonts.bold, fontSize: 16 },
  pill: { maxWidth: '100%', height: 36, paddingHorizontal: 15, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  rows: { borderRadius: 20, overflow: 'hidden' },
  rowItem: { minHeight: 52, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowText: { fontFamily: fonts.body, fontSize: 16, flexShrink: 1 },
  rowNote: { fontFamily: fonts.body, fontSize: 14 },
  pillText: { fontFamily: fonts.semi, fontSize: 13 },
  chip: { maxWidth: '100%', height: 44, paddingHorizontal: 18, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chipSmall: { height: 44, paddingHorizontal: 14 },
  chipText: { fontFamily: fonts.semi, fontSize: 15 },
  option: { minHeight: 60, borderRadius: 18, borderWidth: 2, paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionNote: { fontFamily: fonts.semi, fontSize: 12, lineHeight: 16 },
  box: { borderRadius: 24, padding: 20, gap: 10 },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32 },
});
