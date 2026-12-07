import * as AppleAuthentication from 'expo-apple-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Body, Cta, Fine, H1, Pill, Row, Screen, Stack, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { auth, Cancelled } from '../../services/auth';
import { finishOnboarding, getState, setAccount, setPerson } from '../../state/store';
import { useTheme } from '../../theme';

/** "Want me to remember that?" Shown at the end of onboarding, and again from You or the paywall. */
export default function Remember() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  const leave = () => {
    finishOnboarding();
    if (from) router.back();
    else router.replace('/scan');
  };

  const signIn = async (provider: 'apple' | 'google') => {
    if (busy) return;
    setBusy(true);
    setProblem(false);
    try {
      const account = await auth.signIn(provider);
      setAccount(account);
      if (account.name && !getState().person.name) setPerson(account.name, getState().person.handle);
      leave();
      if (!getState().person.name) router.push('/name');
    } catch (e) {
      // Closing Apple's sheet isn't a problem worth a message.
      if (!(e instanceof Cancelled) && (e as { code?: string })?.code !== 'ERR_REQUEST_CANCELED') setProblem(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen fit>
      <TopBar left={copy.brand} />
      <Stack>
        <H1>{copy.remember.title}</H1>
        <Body>{copy.remember.sub}</Body>
      </Stack>
      <Stack>
        {auth.can.apple ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={theme.mode === 'day' ? AppleAuthentication.AppleAuthenticationButtonStyle.BLACK : AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={26}
            style={{ height: 52, alignSelf: 'stretch' }}
            onPress={() => signIn('apple')}
          />
        ) : null}
        {auth.can.google ? <Cta tone="inverse" label={copy.remember.google} disabled={busy} onPress={() => signIn('google')} /> : null}
        {!auth.can.apple && auth.can.email ? (
          <Cta tone="inverse" label={copy.remember.emailMain} disabled={busy} onPress={() => router.push({ pathname: '/email', params: { from: from ?? '' } })} />
        ) : null}
        {problem ? <Fine center>{copy.remember.unavailable}</Fine> : null}
      </Stack>
      <Stack center>
        <Row>
          {auth.can.apple ? <Pill label={copy.remember.email} disabled={busy} onPress={() => router.push({ pathname: '/email', params: { from: from ?? '' } })} /> : null}
          <Pill label={copy.remember.later} onPress={leave} />
        </Row>
        <Fine center>{copy.remember.note}</Fine>
      </Stack>
    </Screen>
  );
}
