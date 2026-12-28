import { CameraView } from 'expo-camera';
import { useMemo, useRef, useState, type Ref } from 'react';
import { PanResponder, Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { copy } from '../copy/en';
import { Chip, Row } from './ui';

const ULTRA_WIDE = 'AVCaptureDeviceTypeBuiltInUltraWideCamera';
/**
 * expo-camera's zoom runs from 0 (1x) to 1 (the phone's maximum), and every step multiplies. The maximum is roughly
 * 60 to 125 times 1x on iPhones, which puts 2x between 0.144 and 0.168; this is in between, so it shows 1.9x to 2.1x.
 */
const TWO = 0.155;
/** About 5x. Further in, a menu only gets blurry. */
const MAX = 0.36;

export type Look = { wide: boolean; zoom: number };
export const LOOK: Look = { wide: false, zoom: 0 };

const spread = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
};

/** The camera with its zoom: 0.5x (on phones that have that lens), 1x, 2x, or two fingers. Opens at 1x. */
export function MenuCamera({ ref, look, onLook, onReady, bottom = 12 }: { ref: Ref<CameraView>; look: Look; onLook: (l: Look) => void; onReady: () => void; bottom?: number }) {
  const [hasWide, setHasWide] = useState(false);
  // iPhones with two or three lenses fall back to 0.5x whenever the camera (re)starts, and expo-camera only sets the
  // zoom again when the number changes. So after every start the number changes by a hair.
  const [hair, setHair] = useState(0);
  const again = () => setHair((h) => (h === 0.001 ? 0.002 : 0.001));

  const now = useRef({ look, onLook });
  now.current = { look, onLook };
  const pinch = useRef({ from: 0, zoom: 0 });
  const pan = useMemo(() => {
    const start = (e: GestureResponderEvent) => {
      pinch.current = { from: spread(e), zoom: now.current.look.zoom };
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length === 2,
      onMoveShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length === 2,
      onPanResponderGrant: start,
      onPanResponderMove: (e) => {
        const d = spread(e);
        if (d === 0) return;
        if (pinch.current.from === 0) return start(e);
        const zoom = Math.max(0, Math.min(MAX, pinch.current.zoom + Math.log2(d / pinch.current.from) * TWO));
        now.current.onLook({ ...now.current.look, zoom });
      },
      onPanResponderTerminationRequest: () => false,
    });
  }, []);

  const steps: { label: string; look: Look }[] = [
    ...(hasWide ? [{ label: '0.5', look: { wide: true, zoom: 0 } }] : []),
    { label: '1', look: LOOK },
    { label: '2', look: { wide: false, zoom: TWO } },
  ];

  return (
    <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
      <CameraView
        ref={ref}
        style={StyleSheet.absoluteFill}
        facing="back"
        selectedLens={look.wide ? ULTRA_WIDE : undefined}
        zoom={look.zoom + hair}
        onAvailableLensesChanged={({ lenses }) => {
          setHasWide(lenses.some((l) => l.deviceType === ULTRA_WIDE));
          again();
        }}
        onCameraReady={() => {
          again();
          onReady();
        }}
      />
      {Platform.OS === 'ios' ? (
        <View pointerEvents="box-none" style={[styles.steps, { bottom }]}>
          <View style={styles.scrim}>
            <Row gap={6}>
              {steps.map((s) => (
                <Chip
                  key={s.label}
                  small
                  on={s.look.wide === look.wide && Math.abs(s.look.zoom - look.zoom) < 0.01}
                  label={`${s.label}×`}
                  accessibilityLabel={copy.home.zoom(s.label)}
                  onPress={() => onLook(s.look)}
                />
              ))}
            </Row>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 24, padding: 4 },
});
