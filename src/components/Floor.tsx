import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { initial, MAX_TABLES, type Crew } from '../services/crews';
import { fonts, useTheme } from '../theme';

/** A soft pool of light: rings stacked from wide and faint to small and bright. No image needed. */
function Pool({ size }: { size: number }) {
  const theme = useTheme();
  const RINGS = 9;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {Array.from({ length: RINGS }).map((_, k) => {
        const d = size * (1 - k / (RINGS + 1));
        return <View key={k} style={{ position: 'absolute', width: d, height: d, borderRadius: d / 2, backgroundColor: theme.lamp, opacity: theme.mode === 'night' ? 0.028 : 0.022 }} />;
      })}
    </View>
  );
}

/**
 * A round table seen from above, with its chairs. Taken chairs are lit with the person's first
 * letter, empty ones are dashed. On a table's own page the first empty chair is a "+" to invite.
 */
export function TableRing({ crew, size, you, onSeat }: { crew: Pick<Crew, 'name' | 'members' | 'seats'>; size: number; you: string; onSeat?: () => void }) {
  const theme = useTheme();
  const count = Math.max(crew.seats, crew.members.length);
  const seat = Math.round(size * (onSeat ? 0.3 : 0.31));
  const reach = size / 2 + seat * 0.78;
  const box = Math.round((reach + seat / 2) * 2);
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      <Pool size={box * 1.55} />
      {Array.from({ length: count }).map((_, i) => {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        const at = { left: box / 2 + Math.cos(a) * reach - seat / 2, top: box / 2 + Math.sin(a) * reach - seat / 2, width: seat, height: seat, borderRadius: seat / 2 };
        const who = crew.members[i];
        if (who) {
          return (
            <View key={i} style={[styles.seat, at, styles.lit, { backgroundColor: theme.lamp, shadowColor: theme.lamp }]}>
              <Text allowFontScaling={false} style={[styles.letter, { color: theme.lampInk, fontSize: seat * 0.42 }]}>{initial(who, you)}</Text>
            </View>
          );
        }
        if (onSeat && i === crew.members.length) {
          return (
            <Pressable key={i} onPress={onSeat} hitSlop={8} accessibilityRole="button" accessibilityLabel="Invite someone to this seat" style={[styles.seat, at, { borderWidth: 1.5, borderColor: theme.text, backgroundColor: theme.soft }]}>
              <Text allowFontScaling={false} style={[styles.letter, { color: theme.text, fontSize: seat * 0.5, lineHeight: seat * 0.6 }]}>+</Text>
            </Pressable>
          );
        }
        return <View key={i} style={[styles.seat, at, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.line }]} />;
      })}
      <View style={[styles.table, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.soft, borderColor: theme.line }]}>
        {onSeat ? null : (
          <Text allowFontScaling={false} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.name, { color: theme.text, maxWidth: size * 0.8 }]}>
            {crew.name}
          </Text>
        )}
      </View>
    </View>
  );
}

/** Slow drifting fog. */
function Fog({ width, height }: { width: number; height: number }) {
  const theme = useTheme();
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (reduce) return;
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(drift, { toValue: 1, duration: 16000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(drift, { toValue: 0, duration: 16000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        );
        loop.start();
      })
      .catch(() => {});
    return () => loop?.stop();
  }, [drift]);
  const blobs = [
    { x: 0.1, y: 0.12, r: 0.5, dx: 28 },
    { x: 0.85, y: 0.38, r: 0.52, dx: -32 },
    { x: 0.3, y: 0.72, r: 0.56, dx: 22 },
    { x: 0.9, y: 0.95, r: 0.42, dx: -18 },
  ];
  const RINGS = 7;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {blobs.map((b, i) => {
        const r = b.r * width;
        return (
          <Animated.View key={i} style={{ position: 'absolute', left: b.x * width - r, top: b.y * height - r, width: r * 2, height: r * 2, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, b.dx] }) }] }}>
            {Array.from({ length: RINGS }).map((_, k) => {
              const d = r * 2 * (1 - k / RINGS);
              return <View key={k} style={{ position: 'absolute', width: d, height: d, borderRadius: d / 2, backgroundColor: theme.text, opacity: 0.012 }} />;
            })}
          </Animated.View>
        );
      })}
    </View>
  );
}

const TABLE = 78;
const ROW = 184;

/**
 * The floor: a dark room in the fog with fixed spots, two across. A table sits in a pool of
 * light with one status line under it; an empty spot is a dashed "+ Set". Spots are fixed, so
 * tables never overlap. Six spots, more only if someone was invited to more tables than that.
 */
export function Floor({ crews, you, status, onOpen, onNew, setLabel }: { crews: Crew[]; you: string; status: (c: Crew) => string; onOpen: (c: Crew) => void; onNew: () => void; setLabel: string }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const spots = Math.max(MAX_TABLES, crews.length + (crews.length % 2));
  const height = Math.ceil(spots / 2) * ROW + 8;
  const centre = (i: number) => ({ cx: width * (i % 2 ? 0.75 : 0.25), cy: 82 + Math.floor(i / 2) * ROW });
  const canAdd = crews.length < MAX_TABLES;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
      {width ? <Fog width={width} height={height} /> : null}
      {width
        ? Array.from({ length: spots }).map((_, i) => {
            const { cx, cy } = centre(i);
            const crew = crews[i];
            if (!crew) {
              if (!canAdd) return null;
              return (
                <Pressable key={`spot-${i}`} onPress={onNew} accessibilityRole="button" accessibilityLabel={setLabel} style={[styles.spot, { left: cx - TABLE / 2, top: cy - TABLE / 2, borderColor: theme.line }]}>
                  <Text allowFontScaling={false} style={[styles.set, { color: theme.dim }]}>+ {setLabel}</Text>
                </Pressable>
              );
            }
            const half = width / 2;
            return (
              <Pressable key={crew.id} onPress={() => onOpen(crew)} accessibilityRole="button" accessibilityLabel={`${crew.name}. ${status(crew)}`} style={{ position: 'absolute', left: cx - half / 2, top: cy - 82, width: half, height: ROW, alignItems: 'center' }}>
                <View style={{ height: 164, justifyContent: 'center' }}>
                  <TableRing crew={crew} size={TABLE} you={you} />
                </View>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.status, { color: theme.dim, maxWidth: half - 8 }]}>{status(crew)}</Text>
              </Pressable>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.display, textAlign: 'center', fontSize: 14, lineHeight: 15, letterSpacing: -0.2 },
  seat: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  lit: { shadowOpacity: 0.6, shadowRadius: 7, shadowOffset: { width: 0, height: 0 } },
  letter: { fontFamily: fonts.bold, textAlign: 'center' },
  spot: { position: 'absolute', width: TABLE, height: TABLE, borderRadius: TABLE / 2, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  set: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },
  status: { fontFamily: fonts.semi, fontSize: 12, marginTop: -6 },
});
