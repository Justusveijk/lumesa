import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { initial, MAX_SEATS, SEATS, type Crew } from '../services/crews';
import { fonts, useTheme } from '../theme';

/**
 * A round table with its seats. Taken seats are lit with the person's first letter;
 * empty ones are open rings. Used small on the floor and large on a table's own page.
 */
export function TableRing({
  crew,
  size,
  you,
  onSeat,
}: {
  crew: Pick<Crew, 'name' | 'members'>;
  size: number;
  you: string;
  /** Called when the open seat (the first empty one) is tapped. Leave out to make seats inert. */
  onSeat?: () => void;
}) {
  const theme = useTheme();
  const count = Math.min(MAX_SEATS, Math.max(SEATS, crew.members.length + 1));
  const seat = Math.max(16, Math.round(size * 0.22));
  const reach = size / 2 + seat * 0.85;
  const box = (reach + seat / 2) * 2;
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      {Array.from({ length: count }).map((_, i) => {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        const left = box / 2 + Math.cos(a) * reach - seat / 2;
        const top = box / 2 + Math.sin(a) * reach - seat / 2;
        const who = crew.members[i];
        const style = [styles.seat, { left, top, width: seat, height: seat, borderRadius: seat / 2 }];
        if (who) {
          return (
            <View key={i} style={[...style, { backgroundColor: theme.lamp, shadowColor: theme.lamp }, styles.lit]}>
              <Text allowFontScaling={false} style={[styles.initial, { color: theme.lampInk, fontSize: seat * 0.45 }]}>
                {initial(who, you)}
              </Text>
            </View>
          );
        }
        if (!onSeat || i !== crew.members.length) return <View key={i} style={[...style, { borderWidth: 1.5, borderColor: theme.line, borderStyle: 'dashed' }]} />;
        // The first empty seat is the one you tap to invite someone.
        return (
          <Pressable key={i} onPress={onSeat} accessibilityRole="button" accessibilityLabel="Invite someone to this seat" hitSlop={10} style={[...style, { borderWidth: 1.5, borderColor: theme.text }]}>
            <Text allowFontScaling={false} style={[styles.initial, { color: theme.text, fontSize: seat * 0.55, lineHeight: seat * 0.7 }]}>+</Text>
          </Pressable>
        );
      })}
      <View style={[styles.table, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.bg, borderColor: theme.line }]}>
        <Text
          allowFontScaling={false}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={[styles.name, { color: theme.text, fontSize: Math.max(13, size * 0.15), maxWidth: size * 0.78 }]}
        >
          {crew.name}
        </Text>
      </View>
    </View>
  );
}

/** Soft patches of fog that drift slowly across the floor. Built from stacked rings: no image needed. */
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
            Animated.timing(drift, { toValue: 1, duration: 14000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(drift, { toValue: 0, duration: 14000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        );
        loop.start();
      })
      .catch(() => {});
    return () => loop?.stop();
  }, [drift]);

  const blobs = [
    { x: 0.15, y: 0.2, r: 0.55, dx: 30 },
    { x: 0.8, y: 0.35, r: 0.5, dx: -36 },
    { x: 0.35, y: 0.75, r: 0.6, dx: 24 },
    { x: 0.9, y: 0.9, r: 0.45, dx: -20 },
  ];
  const RINGS = 7;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {blobs.map((b, i) => {
        const r = b.r * width;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: b.x * width - r,
              top: b.y * height - r,
              width: r * 2,
              height: r * 2,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, b.dx] }) }],
            }}
          >
            {Array.from({ length: RINGS }).map((_, k) => {
              const d = r * 2 * (1 - k / RINGS);
              return <View key={k} style={{ position: 'absolute', width: d, height: d, borderRadius: d / 2, backgroundColor: theme.text, opacity: 0.018 }} />;
            })}
          </Animated.View>
        );
      })}
    </View>
  );
}

const RING = 84;

/**
 * The restaurant floor: your tables, scattered and named, in a soft fog.
 * The last spot is always an empty table to set.
 */
export function Floor({ crews, you, onOpen, onNew, newLabel }: { crews: Crew[]; you: string; onOpen: (c: Crew) => void; onNew: () => void; newLabel: string }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const spots = crews.length + 1;
  const rows = Math.ceil(spots / 2);
  const rowH = 170;
  const height = Math.max(380, 60 + rows * rowH);
  const place = (i: number) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    return { cx: width * (col ? 0.7 : 0.3), cy: 110 + row * rowH + (col ? 60 : 0) };
  };
  const ringBox = (RING / 2 + Math.max(16, Math.round(RING * 0.22)) * 1.35) * 2;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={[styles.floor, { height, backgroundColor: theme.soft }]}>
      {width ? <Fog width={width} height={height} /> : null}
      {width
        ? crews.map((c, i) => {
            const { cx, cy } = place(i);
            return (
              <Pressable
                key={c.id}
                onPress={() => onOpen(c)}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}, ${c.members.length} at the table`}
                style={{ position: 'absolute', left: cx - ringBox / 2, top: cy - ringBox / 2 }}
              >
                <TableRing crew={c} size={RING} you={you} />
              </Pressable>
            );
          })
        : null}
      {width ? (
        <Pressable
          onPress={onNew}
          accessibilityRole="button"
          accessibilityLabel={newLabel}
          style={[
            styles.newTable,
            { left: place(crews.length).cx - RING / 2, top: place(crews.length).cy - RING / 2, width: RING, height: RING, borderRadius: RING / 2, borderColor: theme.text },
          ]}
        >
          <Text allowFontScaling={false} style={[styles.plus, { color: theme.text }]}>+</Text>
          <Text allowFontScaling={false} style={[styles.newLabel, { color: theme.text }]}>{newLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  floor: { borderRadius: 28, overflow: 'hidden' },
  table: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.display, textAlign: 'center', letterSpacing: -0.3 },
  seat: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  lit: { shadowOpacity: 0.7, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  initial: { fontFamily: fonts.bold, textAlign: 'center' },
  newTable: { position: 'absolute', borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  plus: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 26 },
  newLabel: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },
});
