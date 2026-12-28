import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { readAsStringAsync } from 'expo-file-system/legacy';
import { Linking, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lamp } from '../../components/Lamp';
import { useFeature } from '../../components/Feature';
import { Feedback } from '../../components/Feedback';
import { PrivacyNotice, usePrivacyNotice } from '../../components/PrivacyNotice';
import { Body, Caps, Cta, Fine, H1, H2, Pill, Row, Screen, Stack, Strong, TopBar, useCompact } from '../../components/ui';
import { TunePrompt, useTunePrompt } from '../../components/TunePrompt';
import { LOOK, MenuCamera } from '../../components/MenuCamera';
import { copy } from '../../copy/en';
import { BAR_SPACE, MAX_PAGES, MAX_PDF_BASE64, pending, scanBus } from '../../nav';
import { askLocation, currentSpot, locationAllowed } from '../../services/location';
import { nearbyMenus, type NearbyMenu } from '../../services/nearby';
import { prepareMenuPhoto } from '../../services/photo';
import { ateAt, canPick, knownPlaces, markSeen, paywallOn, picksAvailable, useStore } from '../../state/store';
import { ThemeProvider, useTheme } from '../../theme';
import { night } from '../../theme/colors';

const ASK_AFTER = 20 * 60 * 1000;
const STALE_AFTER = 60 * 24 * 60 * 60 * 1000;
/** Everything above and below the camera once there is a photo, apart from the heading: top bar, "Read it", the two small buttons, the tab bar and the gaps between them. */
const AROUND_CAMERA = 12 + 36 + 3 * 22 + 52 + 12 + 36 + 68 + 12;

function greeting() {
  const h = new Date().getHours();
  // Past midnight it's still the evening out, not the morning.
  return h >= 5 && h < 12 ? copy.home.greeting.morning : h >= 12 && h < 18 ? copy.home.greeting.afternoon : copy.home.greeting.evening;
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
  const [full, setFull] = useState(false);
  const [look, setLook] = useState(LOOK);
  const [note, setNote] = useState('');
  const places = knownPlaces(visits, menus);
  // Ask how it was once they've had time to eat, not while the plate is still on its way.
  const toJudge = ateAt(visits).find((v) => !v.verdict && Date.now() - new Date(v.date).getTime() > ASK_AFTER);
  const stale = (iso: string) => Date.now() - new Date(iso).getTime() > STALE_AFTER;

  const addPage = useCallback((base64: string | null | undefined) => {
    if (base64) setPages((p) => (p.length >= MAX_PAGES ? p : [...p, base64]));
  }, []);

  const readPages = () => {
    if (pages.length === 0) return;
    pending.images = pages;
    pending.pdf = null;
    setPages([]);
    setFull(false);
    router.push({ pathname: '/reading', params: { mode: 'scan' } });
  };

  const usePdf = async () => {
    if (!canPick()) return router.push('/paywall');
    setNote('');
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets[0]) return;
      const data = await readAsStringAsync(result.assets[0].uri, { encoding: 'base64' });
      if (data.length > MAX_PDF_BASE64) return setNote(copy.reading.tooBigSub);
      pending.images = [];
      pending.pdf = data;
      setPages([]);
      router.push({ pathname: '/reading', params: { mode: 'scan' } });
    } catch {
      setNote(copy.home.pdfFailed);
    }
  };

  const capture = useCallback(async () => {
    if (busy.current) return;
    if (!canPick()) return router.push('/paywall');
    if (!permission?.granted) {
      // After a no, the lamp takes them where the camera can be switched back on.
      if (permission?.canAskAgain === false) Linking.openSettings().catch(() => {});
      else await requestPermission();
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
  // Menus Lumesa already has for places around here. Never asks for location by itself.
  const nearbyOn = useFeature('nearby');
  const [near, setNear] = useState<{ menus: NearbyMenu[]; warming: boolean; allowed: boolean | null }>({ menus: [], warming: false, allowed: null });
  const loadNear = useCallback(async () => {
    if (!(await locationAllowed())) return setNear({ menus: [], warming: false, allowed: false });
    const spot = await currentSpot();
    const found = spot ? await nearbyMenus(spot) : { menus: [], warming: false };
    setNear({ ...found, allowed: true });
  }, []);
  useEffect(() => {
    if (nearbyOn) loadNear();
  }, [nearbyOn, loadNear]);
  const allowNear = async () => {
    const res = await askLocation();
    if (res === 'granted') loadNear();
    else if (res === 'blocked') Linking.openSettings();
  };
  const have = new Set(Object.values(menus).map((m) => m.place.trim().toLowerCase()));
  const nearList = near.menus.filter((m) => !menus[m.id] && !have.has(m.name.toLowerCase())).slice(0, 6);
  const pickNear = (id: string) => {
    if (!canPick()) return router.push('/paywall');
    router.push({ pathname: '/reading', params: { mode: 'shared', menuId: id } });
  };
  const compact = useCompact();
  // Short screens (an iPad runs the app at 375x667): a lower camera box keeps photo and PDF above the tab bar.
  const { width, height } = useWindowDimensions();
  const short = height < 720;
  // Once there is a photo, "Read it" is the next step, so it has to be in view: the camera gives up
  // the height that the heading, the buttons and the floating tab bar need.
  const insets = useSafeAreaInsets();
  const [headHeight, setHeadHeight] = useState(80);
  // Always a height, never an aspect ratio: iOS keeps an old ratio when it's taken away, and then the box runs off the screen.
  const boxWidth = width - 48;
  const cameraEmpty = boxWidth / (compact ? (short ? 1.45 : 1.2) : 3 / 4);
  const cameraWithPages = Math.max(140, Math.min(boxWidth * (4 / 3), height - insets.top - Math.max(insets.bottom, 12) - headHeight - AROUND_CAMERA));
  // The guide opens by itself once, before the first scan. The short wait lets a page that opens
  // right after onboarding (your name) go first; the guide then follows when that one closes.
  const path = usePathname();
  const showGuide = useStore((s) => s.hydrated && s.visits.length === 0 && !s.seen.includes('how'));
  useEffect(() => {
    if (path !== '/scan' || !showGuide) return;
    const t = setTimeout(() => {
      markSeen('how');
      router.push('/how');
    }, 400);
    return () => clearTimeout(t);
  }, [path, showGuide]);
  const privacyNotice = usePrivacyNotice();
  const tunePrompt = useTunePrompt();
  const whereOn = useFeature('whereWhat');
  const wrappedOn = useFeature('wrapped');
  const selling = useStore((s) => paywallOn(s));
  const picksLabel = plan.sub || beta ? copy.home.unlimited : copy.home.freePicks(picksAvailable(plan));

  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <TopBar
        left={copy.brand}
        right={
          <Row>
            {selling ? <Pill label={picksLabel} onPress={() => router.push('/paywall')} /> : null}
            <Pill label={copy.how.open} onPress={() => router.push('/how')} />
          </Row>
        }
      />
      {pages.length > 0 ? (
        <View onLayout={(e) => setHeadHeight(e.nativeEvent.layout.height)} accessibilityLiveRegion="polite" style={{ gap: 4 }}>
          <H2 center>{copy.home.gotPages(pages.length)}</H2>
          <Body center>{pages.length >= MAX_PAGES ? copy.home.pagesFull : copy.home.nextStep}</Body>
        </View>
      ) : (
        <Stack gap={8} center>
          <H1 center>{`${greeting()} ${copy.home.title}`}</H1>
          <Body center>{copy.home.sub}</Body>
        </Stack>
      )}

      {toJudge && pages.length === 0 ? <Feedback key={toJudge.id} visit={toJudge} /> : null}
      {privacyNotice && !toJudge && pages.length === 0 ? <PrivacyNotice /> : null}
      {tunePrompt && !privacyNotice && !toJudge && pages.length === 0 ? <TunePrompt /> : null}

      <View style={[styles.camera, { height: pages.length > 0 ? cameraWithPages : cameraEmpty }, { backgroundColor: theme.soft, borderColor: theme.dim }]}>
        {permission?.granted ? (
          <>
            <ThemeProvider palette={night}>
              {full ? null : <MenuCamera ref={camera} look={look} onLook={setLook} onReady={() => setReady(true)} />}
              <View style={[styles.expand, styles.scrim]}>
                <Pill label={copy.home.fullScreen} onPress={() => setFull(true)} />
              </View>
            </ThemeProvider>
            {pages.length > 0 ? (
              <View style={styles.count}>
                <Lamp size={40} mood="still" label={String(pages.length)} labelSize={16} />
              </View>
            ) : null}
          </>
        ) : (
          <Stack center gap={14} style={{ padding: 24 }}>
            {permission?.canAskAgain === false ? (
              <>
                <Body center>{copy.home.cameraDenied}</Body>
                <Pill label={copy.home.cameraSettings} onPress={() => Linking.openSettings().catch(() => {})} />
              </>
            ) : (
              <>
                <Body center>{copy.home.cameraOff}</Body>
                <Pill label={copy.home.cameraContinue} onPress={() => requestPermission()} />
              </>
            )}
          </Stack>
        )}
      </View>

      {pages.length > 0 ? (
        <Stack center>
          <Cta label={`${copy.home.readIt} \u00b7 ${copy.home.pages(pages.length)}`} onPress={readPages} />
          <Row>
            {pages.length < MAX_PAGES ? <Pill label={copy.home.pickPhoto} onPress={usePhotos} /> : null}
            <Pill label={copy.home.startOver} onPress={() => setPages([])} />
          </Row>
        </Stack>
      ) : (
        <Row style={{ justifyContent: 'center' }}>
          <Pill label={copy.home.pickPhoto} onPress={usePhotos} />
          <Pill label={copy.home.pickPdf} onPress={usePdf} />
        </Row>
      )}
      {note ? <Fine center>{note}</Fine> : null}

      <Modal visible={full} animationType="slide" onRequestClose={() => setFull(false)} supportedOrientations={['portrait']}>
        <SafeAreaProvider>
        <ThemeProvider palette={night}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          {full && permission?.granted ? <MenuCamera ref={camera} look={look} onLook={setLook} onReady={() => setReady(true)} bottom={Math.max(insets.bottom, 12) + 146} /> : null}
          <SafeAreaView pointerEvents="box-none" style={styles.fullUi} edges={['top', 'bottom']}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={styles.scrim}>
                <Pill label={copy.home.fullClose} onPress={() => setFull(false)} />
              </View>
              {pages.length > 0 ? <Pill label={copy.home.pages(pages.length)} onPress={() => setFull(false)} /> : <View />}
            </Row>
            <View style={styles.fullBar}>
              <View style={{ width: 120 }} />
              <Lamp size={84} mood="idle" onPress={capture} accessibilityLabel={copy.home.scanLabel} />
              <View style={{ width: 120, alignItems: 'flex-end' }}>
                {pages.length > 0 ? <Cta label={copy.home.readIt} onPress={readPages} /> : null}
              </View>
            </View>
          </SafeAreaView>
        </View>
        </ThemeProvider>
        </SafeAreaProvider>
      </Modal>

      {whereOn || (wrappedOn && ateAt(visits).length > 0) ? (
        <Row wrap style={{ justifyContent: 'center' }}>
          {whereOn ? <Pill label={copy.where.entry} onPress={() => router.push('/where')} /> : null}
          {wrappedOn && ateAt(visits).length > 0 ? <Pill label={copy.wrapped.entry} onPress={() => router.push('/wrapped')} /> : null}
        </Row>
      ) : null}

      {nearbyOn && near.allowed === false ? (
        <Stack center gap={10}>
          <Fine center>{copy.home.nearAsk}</Fine>
          <Pill label={copy.home.nearAllow} onPress={allowNear} />
        </Stack>
      ) : null}
      {nearbyOn && nearList.length > 0 ? (
        <View>
          <Caps style={{ paddingBottom: 6 }}>{copy.home.near}</Caps>
          {nearList.map((m) => (
            <Pressable key={m.id} onPress={() => pickNear(m.id)} accessibilityRole="button" style={[styles.place, { borderTopColor: theme.line }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{m.name}</Strong>
                <Fine>
                  {m.source !== 'web' ? copy.home.nearScan : m.meal === 'lunch' || m.meal === 'breakfast' ? copy.home.nearWebMeal(m.meal) : copy.home.nearWeb}
                </Fine>
              </View>
              <Caps>{copy.home.nearPick}</Caps>
            </Pressable>
          ))}
        </View>
      ) : nearbyOn && near.allowed && near.warming ? (
        <Fine center>{copy.home.nearWarming}</Fine>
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
  camera: { borderRadius: 28, borderWidth: 2, borderStyle: 'dashed', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  expand: { position: 'absolute', top: 12, right: 12 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 22 },
  count: { position: 'absolute', top: 12, left: 12 },
  fullUi: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  fullBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: 1 },
});
