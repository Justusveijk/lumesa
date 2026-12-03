import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';
import { Body, Box, Caps, Chip, Cta, Fine, H1, Pill, Row, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { auth, providerName } from '../services/auth';
import { config } from '../services/config';
import { purchases } from '../services/purchases';
import { applyGrant, forgetTaste, setAccount, setAppearance, useStore, wipeAfterDelete, type Appearance } from '../state/store';

export default function Settings() {
  const account = useStore((s) => s.account);
  const plan = useStore((s) => s.plan);
  const appearance = useStore((s) => s.appearance);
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
    setAccount(null);
  };

  /** Clears every screen on the stack, then lets the gate decide where to go. */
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
      try {
        await auth.deleteAccount(account);
        wipeAfterDelete();
        setConfirm(null);
        restart();
      } catch {
        setConfirm(null);
        setMessage(copy.remember.unavailable);
      }
    }
  };

  return (
    <Screen scroll>
      <TopBar left={copy.brand} right={<Pill label={c.back} onPress={() => router.back()} />} />
      <H1>{c.title}</H1>

      <Stack>
        <Caps>{c.account}</Caps>
        <Body>{account ? c.signedIn(providerName[account.provider]) : c.guest}</Body>
        <Row wrap>
          {account ? (
            <Pill label={c.logOut} onPress={logOut} />
          ) : (
            <Pill label={c.logIn} onPress={() => router.push({ pathname: '/remember', params: { from: 'settings' } })} />
          )}
        </Row>
      </Stack>

      <Stack>
        <Caps>{c.plan}</Caps>
        <Body>{plan.sub ? c.planSub : plan.picksLeft > 0 ? c.planPack(plan.picksLeft) : c.planNone}</Body>
        <Row wrap>
          <Pill label={c.manage} onPress={() => router.push('/paywall')} />
          <Pill label={c.restore} onPress={restore} />
        </Row>
      </Stack>

      <Stack>
        <Caps>{c.appearance}</Caps>
        <Row wrap gap={8}>
          {(['auto', 'day', 'night'] as Appearance[]).map((a) => (
            <Chip key={a} small label={c.appearanceOptions[a]} on={appearance === a} onPress={() => setAppearance(a)} />
          ))}
        </Row>
      </Stack>

      <Stack>
        <Caps>{c.about}</Caps>
        <Row wrap>
          <Pill label={c.terms} onPress={() => open(config.termsUrl)} />
          <Pill label={c.privacy} onPress={() => open(config.privacyUrl)} />
          <Pill label={c.contact} onPress={() => open(config.contactEmail ? `mailto:${config.contactEmail}` : '')} />
        </Row>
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
          <Row wrap>
            <Pill label={c.reset} onPress={() => setConfirm('reset')} />
            {account ? <Pill label={c.delete} onPress={() => setConfirm('delete')} /> : null}
          </Row>
        )}
      </Stack>

      <Fine>{`${c.version(Constants.expoConfig?.version ?? '1.0.0')} · ${copy.byline}`}</Fine>
    </Screen>
  );
}
