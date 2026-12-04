import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useFeature } from '../../components/Feature';
import { Feedback } from '../../components/Feedback';
import { Body, Caps, Cta, Fine, H1, Pill, Row, Screen, Stack, Strong, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE, MAX_PAGES, pending, scanBus } from '../../nav';
import { prepareMenuPhoto } from '../../services/photo';
import { canPick, knownPlaces, picksAvailable, useStore } from '../../state/store';
import { useTheme } from '../../theme';

const ASK_AFTER = 20 * 60 * 1000;
const STALE_AFTER = 60 * 24 * 60 * 60 * 1000;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? copy.home.greeting.morning : h < 18 ? copy.home.greeting.afternoon : copy.home.greeting.evening;
}

export default function Scan() {
  const theme = useTheme();
  const plan = useStore((s) => s.plan);
  const visits = useStore((s) => s.visits);
  const menus = useStore((s) => s.menus);
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const busy = useRef(false);
  // One photo per page of the menu. Nothing is read until the person says so.
  const [pages, setPages] = useState<string[]>([]);
  const places = knownPlaces(visits, menus);
  // Ask how it was once they've had time to eat, not while the plate is still on its way.
  const toJudge = visits.find((v) => !v.verdict && Date.now() - new Date(v.date).getTime() > ASK_AFTER);
  const stale = (iso: string) => Date.now() - new Date(iso).getTime() > STALE_AFTER;

  const addPage = useCallback((base64: string | null | undefined) => {
    if (base64) setPages((p) => (p.length >= MAX_PAGES ? p : [...p, base64]));
  }, []);

  const readPages = () => {
    if (pages.length === 0) return;
    pending.images = pages;
    setPages([]);
    router.push({ pathname: '/reading', params: { mode: 'scan' } });
  };

  const capture = useCallback(async () => {
    if (busy.current) return;
    if (!canPick()) return router.push('/paywall');
    if (!permission?.granted) {
      if (permission?.canAskAgain !== false) await requestPermission();
      return;
    }
    if (!ready || !camera.current) return;
    busy.current = true;
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.8, shutterSound: false });
      if (photo) addPage(await prepareMenuPhoto(photo.uri, photo.width, photo.height));
    } catch {
      // The camera was interrupted. Nothing to do; the person can tap again.
    } finally {
      busy.current = false;
    }
  }, [permission, ready, addPage, requestPermission]);

  // The lamp in the tab bar is the shutter.
  useEffect(() => scanBus.on(capture), [capture]);

  const usePhotos = async () => {
    if (!canPick()) return router.push('/paywall');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsMultipleSelection: true,
      selectionLimit: MAX_PAGES - pages.length,
    });
    if (result.canceled) return;
    for (const a of result.assets) addPage(await prepareMenuPhoto(a.uri, a.width, a.height));
  };

  const again = (menuId: string) => {
    if (!canPick()) return router.push('/paywall');
    router.push({ pathname: '/reading', params: { mode: 'known', menuId } });
  };

  const beta = useStore((s) => s.beta);
  const whereOn = useFeature('whereWhat');
  const wrappedOn = useFeature('wrapped');
  const picksLabel = plan.sub || beta ? copy.home.unlimited : copy.home.freePicks(picksAvailable(plan));

  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <TopBar left={copy.brand} right={<Pill label={picksLabel} onPress={() => router.push('/paywall')} />} />
      <Stack gap={8} center>
        <H1 center>{`${greeting()} ${copy.home.title}`}</H1>
        <Body center>{copy.home.sub}</Body>
      </Stack>

      {toJudge ? <Feedback key={toJudge.id} visit={toJudge} /> : null}

      <View style={[styles.camera, { backgroundColor: theme.soft, borderColor: theme.dim }]}>
        {permission?.granted ? (
          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setReady(true)} />
        ) : (
          <Stack center gap={14} style={{ padding: 24 }}>
            <Body center>{copy.home.cameraOff}</Body>
            {permission?.canAskAgain === false ? (
              <Pill label={copy.home.cameraSettings} onPress={() => Linking.openSettings()} />
            ) : (
              <Pill label={copy.home.cameraAllow} onPress={() => requestPermission()} />
            )}
          </Stack>
        )}
      </View>

      {pages.length > 0 ? (
        <Stack center>
          <Cta label={`${copy.home.readIt} \u00b7 ${copy.home.pages(pages.length)}`} onPress={readPages} />
          <Fine center>{pages.length >= MAX_PAGES ? copy.home.pagesFull : copy.home.morePages}</Fine>
          <Row>
            {pages.length < MAX_PAGES ? <Pill label={copy.home.pickPhoto} onPress={usePhotos} /> : null}
            <Pill label={copy.home.startOver} onPress={() => setPages([])} />
          </Row>
        </Stack>
      ) : (
        <View style={{ alignItems: 'center' }}>
          <Pill label={copy.home.pickPhoto} onPress={usePhotos} />
        </View>
      )}

      {whereOn || (wrappedOn && visits.length > 0) ? (
        <Row wrap style={{ justifyContent: 'center' }}>
          {whereOn ? <Pill label={copy.where.entry} onPress={() => router.push('/where')} /> : null}
          {wrappedOn && visits.length > 0 ? <Pill label={copy.wrapped.entry} onPress={() => router.push('/wrapped')} /> : null}
        </Row>
      ) : null}

      {places.length > 0 ? (
        <View>
          <Caps style={{ paddingBottom: 6 }}>{copy.home.known}</Caps>
          {places.map(({ menu, lastDish }) => (
            <Pressable key={menu.id} onPress={() => again(menu.id)} accessibilityRole="button" style={[styles.place, { borderTopColor: theme.line }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{menu.place}</Strong>
                <Fine>{stale(menu.scannedAt) ? copy.home.stale : copy.home.lastTime(lastDish)}</Fine>
              </View>
              <Caps>{copy.home.again}</Caps>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  camera: { height: 300, borderRadius: 28, borderWidth: 2, borderStyle: 'dashed', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: 1 },
});
