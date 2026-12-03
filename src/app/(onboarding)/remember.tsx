import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Body, Cta, Fine, H1, Pill, Row, Screen, Stack, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { auth, type Provider } from '../../services/auth';
import { finishOnboarding, setAccount } from '../../state/store';

/** "Want me to remember that?" Shown at the end of onboarding, and again from You or the paywall. */
export default function Remember() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  const leave = () => {
    finishOnboarding();
    if (from) router.back();
    else router.replace('/scan');
  };

  const signIn = async (provider: Provider) => {
    if (busy) return;
    setBusy(true);
    setProblem(false);
    try {
      setAccount(await auth.signIn(provider));
      leave();
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar left={copy.brand} />
      <Stack>
        <H1>{copy.remember.title}</H1>
        <Body>{copy.remember.sub}</Body>
      </Stack>
      <Stack>
        <Cta tone="inverse" label={copy.remember.apple} disabled={busy} onPress={() => signIn('apple')} />
        <Cta tone="inverse" label={copy.remember.google} disabled={busy} onPress={() => signIn('google')} />
        {problem ? <Fine center>{copy.remember.unavailable}</Fine> : null}
      </Stack>
      <Stack center>
        <Row>
          <Pill label={copy.remember.email} disabled={busy} onPress={() => signIn('email')} />
          <Pill label={copy.remember.later} onPress={leave} />
        </Row>
        <Fine center>{copy.remember.note}</Fine>
      </Stack>
    </Screen>
  );
}
