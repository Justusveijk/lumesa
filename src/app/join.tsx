import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Lamp } from '../components/Lamp';
import { Body, Cta, H1, Pill, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { demoMode } from '../services/config';
import { CrewError, crews } from '../services/crews';
import { useStore } from '../state/store';

/** Opened from an invite link: lumesa://join?code=ABC123 */
export default function Join() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const account = useStore((s) => s.account);
  const hydrated = useStore((s) => s.hydrated);
  const [note, setNote] = useState('');
  const signedIn = demoMode || !!account;

  useEffect(() => {
    if (!hydrated || !signedIn || !code) return;
    crews
      .join(code)
      .then((id) => (id ? router.replace({ pathname: '/crew', params: { id } }) : router.replace('/friends')))
      .catch((e) => setNote(copy.friends.errors[e instanceof CrewError ? e.kind : 'offline']));
  }, [hydrated, signedIn, code]);

  return (
    <Screen fit>
      <TopBar left={copy.brand} right={<Pill label={copy.common.close} onPress={() => router.replace('/friends')} />} />
      <Stack gap={20}>
        <Lamp size={90} mood={note ? 'sad' : 'think'} />
        <H1>{copy.friends.title}</H1>
        <Body>{note || (signedIn ? '' : copy.friends.loggedOutSub)}</Body>
      </Stack>
      {!signedIn ? <Cta label={copy.friends.logIn} onPress={() => router.push({ pathname: '/remember', params: { from: 'join' } })} /> : null}
    </Screen>
  );
}
