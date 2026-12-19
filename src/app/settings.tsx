import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Modal, StyleSheet, TextInput, View } from 'react-native';
import { Lamp } from '../components/Lamp';
import { Body, Box, Caps, Chip, Cta, Fine, H1, Pill, Row, RowItem, Rows, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { auth, providerName } from '../services/auth';
import { clearCrews } from '../services/crews';
import { allowNotifications, forgetPushToken, registerForTableNews, turnOffNotifications, muteNotifications } from '../services/push';
import { config } from '../services/config';
import { redeemBetaCode } from '../services/features';
import { useFeature } from '../components/Feature';
import { purchases } from '../services/purchases';
import { applyGrant, forgetTaste, resetTaste, setShareStats, setShareVisits, picksAvailable, refreshFeatures, setAccount, paywallOn, setAppearance, setBeta, setNotify, useStore, wipeAfterDelete, type Appearance } from '../state/store';
import { fonts, useTheme } from '../theme';

export default function Settings() {
  const account = useStore((s) => s.account);
  const person = useStore((s) => s.person);
  const plan = useStore((s) => s.plan);
  const theme = useTheme();
  const appearance = useStore((s) => s.appearance);
  const beta = useStore((s) => s.beta);
  const [code, setCode] = useState('');
  const [betaNote, setBetaNote] = useState('');

  const joinBeta = async () => {
    const ok = await redeemBetaCode(code);
    setBetaNote(ok ? '' : c.betaWrong);
    if (ok) {
      setBeta(true);
      setCode('');
      refreshFeatures();
    }
  };
  const [confirm, setConfirm] = useState<null | 'reset' | 'delete'>(null);
  const [message, setMessage] = useState('');
  const c = copy.settings;

  const open = (url: string) => (url ? Linking.openURL(url).catch(() => {}) : setMessage(c.linkSoon));

  const restore = async () => {
    try {
      const grant = await purchases.restore();
      if (grant) applyGrant(grant);
      setMessage(grant ? copy.paywall.restored : copy.paywall.nothingToRestore);
    } catch {
      setMessage(copy.paywall.unavailable);
    }
  };

  const logOut = async () => {
    await auth.signOut().catch(() => {});
    await forgetPushToken();
    setAccount(null);
    clearCrews();
  };

  /** Clears every screen on the stack, then lets the gate decide where to go. */
  const shareStats = useStore((st) => st.shareStats !== false);
  const shareVisits = useStore((st) => st.shareVisits === true);
  const friendsHereOn = useFeature('friendsHere');
  const selling = useStore((st) => paywallOn(st));
  const notify = useStore((st) => st.notify !== false);
  const [blocked, setBlocked] = useState(false);
  const notifyOn = async () => {
    setNotify(true);
    muteNotifications(false);
    const ok = await allowNotifications();
    setBlocked(!ok);
    if (ok) registerForTableNews(false);
  };
  const notifyOff = () => {
    setNotify(false);
    setBlocked(false);
    turnOffNotifications();
  };
  const [deleting, setDeleting] = useState(false);
  const restart = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  const run = async () => {
    if (confirm === 'reset') {
      forgetTaste();
      setConfirm(null);
      restart();
      return;
    }
    if (confirm === 'delete' && account) {
      // A calm full-screen "clearing" page covers the app while everything is removed,
      // so nothing flickers underneath. It stays up until the welcome screen has taken over.
      setDeleting(true);
      try {
        await Promise.all([auth.deleteAccount(account), new Promise((r) => setTimeout(r, 1400))]);
        wipeAfterDelete();
        clearCrews();
        setConfirm(null);
        restart();
        setTimeout(() => setDeleting(false), 600);
      } catch {
        setDeleting(false);
        setConfirm(null);
        setMessage(c.deleteFailed);
      }
    }
  };

  return (
    <Screen scroll>
      <Modal visible={deleting} animationType="fade" statusBarTranslucent>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 32, backgroundColor: theme.bg }}>
          <Lamp size={96} mood="think" />
          <H1 center>{c.deletingTitle}</H1>
          <Body center>{c.deletingSub}</Body>
        </View>
      </Modal>
      <TopBar left={copy.brand} right={<Pill label={c.back} onPress={() => router.back()} />} />
      <H1>{c.title}</H1>

      <Stack>
        <Caps>{c.account}</Caps>
        <Body>{account ? c.signedIn(providerName[account.provider]) : c.guest}</Body>
        <Rows>
          {account ? <RowItem label={person.name || person.handle ? copy.you.editName : copy.you.addName} onPress={() => router.push('/name')} /> : null}
          {account ? (
            <RowItem label={c.logOut} arrow={false} onPress={logOut} />
          ) : (
            <RowItem label={c.logIn} onPress={() => router.push({ pathname: '/remember', params: { from: 'settings' } })} />
          )}
        </Rows>
      </Stack>

      <Stack>
        <Caps>{c.taste}</Caps>
        <Rows>
          <RowItem
            label={copy.you.redoTaste}
            onPress={() => {
              resetTaste();
              router.push({ pathname: '/swipes', params: { redo: '1' } });
            }}
          />
          <RowItem label={copy.you.editRules} onPress={() => router.push({ pathname: '/rules', params: { edit: '1' } })} />
        </Rows>
      </Stack>

      {selling ? (
      <Stack>
        <Caps>{c.plan}</Caps>
        <Body>{plan.sub || beta ? c.planSub : picksAvailable(plan) > 0 ? c.planPack(picksAvailable(plan)) : c.planNone}</Body>
        <Row wrap>
          <Pill label={c.manage} onPress={() => router.push('/paywall')} />
          <Pill label={c.restore} onPress={restore} />
        </Row>
      </Stack>
      ) : null}

      <Stack>
        <Caps>{c.appearance}</Caps>
        <Row wrap gap={8}>
          {(['auto', 'day', 'night'] as Appearance[]).map((a) => (
            <Chip key={a} small label={c.appearanceOptions[a]} on={appearance === a} onPress={() => setAppearance(a)} />
          ))}
        </Row>
      </Stack>

      <Stack>
        <Caps>{c.betaLabel}</Caps>
        {beta ? (
          <>
            <Body>{c.betaOn}</Body>
            <Fine>{c.betaTester}</Fine>
            <Row>
              <Pill label={c.betaLeave} onPress={() => setBeta(false)} />
            </Row>
          </>
        ) : (
          <Row>
            <TextInput
              value={code}
              onChangeText={setCode}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={c.betaPlaceholder}
              placeholder={c.betaPlaceholder}
              placeholderTextColor={theme.dim}
              onSubmitEditing={joinBeta}
              style={[styles.code, { backgroundColor: theme.tint, color: theme.text }]}
            />
            <Pill label={c.betaJoin} onPress={joinBeta} />
          </Row>
        )}
        {betaNote ? <Fine>{betaNote}</Fine> : null}
      </Stack>

      <Stack>
        <Caps>{c.notifyLabel}</Caps>
        <Fine>{c.notifySub}</Fine>
        <Row wrap>
          <Chip label={c.notifyOn} on={notify} onPress={notifyOn} />
          <Chip label={c.notifyOff} on={!notify} onPress={notifyOff} />
        </Row>
        {blocked ? (
          <>
            <Fine>{c.notifyBlocked}</Fine>
            <Row>
              <Pill label={c.notifyOpen} onPress={() => Linking.openSettings().catch(() => {})} />
            </Row>
          </>
        ) : null}
      </Stack>

      <Stack>
        <Caps>{c.statsLabel}</Caps>
        <Fine>{c.statsSub}</Fine>
        <Row wrap>
          <Chip label={c.statsOn} on={shareStats} onPress={() => setShareStats(true)} />
          <Chip label={c.statsOff} on={!shareStats} onPress={() => setShareStats(false)} />
        </Row>
      </Stack>

      {friendsHereOn && account ? (
        <Stack>
          <Caps>{c.friendsHereLabel}</Caps>
          <Fine>{c.friendsHereSub}</Fine>
          <Row wrap>
            <Chip label={c.friendsHereOn} on={shareVisits} onPress={() => setShareVisits(true)} />
            <Chip label={c.friendsHereOff} on={!shareVisits} onPress={() => setShareVisits(false)} />
          </Row>
        </Stack>
      ) : null}

      <Stack>
        <Caps>{c.about}</Caps>
        <Rows>
          <RowItem label={c.terms} onPress={() => open(config.termsUrl)} />
          <RowItem label={c.privacy} onPress={() => open(config.privacyUrl)} />
          <RowItem label={c.contact} onPress={() => open(config.contactEmail ? `mailto:${config.contactEmail}` : '')} />
        </Rows>
        {message ? <Fine>{message}</Fine> : null}
      </Stack>

      <Stack>
        <Caps>{c.danger}</Caps>
        {confirm ? (
          <Box>
            <Body>{confirm === 'reset' ? c.resetConfirm : c.deleteConfirm}</Body>
            <Cta label={c.confirm} onPress={run} />
            <Row style={{ justifyContent: 'center' }}>
              <Pill label={c.cancel} onPress={() => setConfirm(null)} />
            </Row>
          </Box>
        ) : (
          <Rows>
            <RowItem label={c.reset} onPress={() => setConfirm('reset')} />
            {account ? <RowItem label={c.delete} tone="danger" onPress={() => setConfirm('delete')} /> : null}
          </Rows>
        )}
      </Stack>

      <Fine>{`${c.version(Constants.expoConfig?.version ?? '1.0.0')} · ${copy.byline}`}</Fine>
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { flex: 1, height: 44, borderRadius: 22, paddingHorizontal: 16, fontFamily: fonts.semi, fontSize: 15, letterSpacing: 0 },
});
