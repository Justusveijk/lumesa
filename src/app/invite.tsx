import { OnlyWhen, useFeature } from '../components/Feature';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput } from 'react-native';
import { Lamp } from '../components/Lamp';
import { Body, Cta, Fine, H1, Pill, Screen, Stack, TopBar, FONT_CAP } from '../components/ui';
import { copy } from '../copy/en';
import { demoMode } from '../services/config';
import { claimInvite, keepInviteCode, type ClaimResult } from '../services/invites';
import { useStore } from '../state/store';
import { fonts, useTheme } from '../theme';

/** Opened from a friend's link (lumesa://invite?code=ABC234), or from You to type a code. */
export default function InviteGate() {
  const on = useFeature('invite');
  return (
    <OnlyWhen on={on}>
      <Invite />
    </OnlyWhen>
  );
}

function Invite() {
  const theme = useTheme();
  const { code: fromLink } = useLocalSearchParams<{ code?: string }>();
  const account = useStore((s) => s.account);
  const signedIn = demoMode || !!account;
  const [code, setCode] = useState((fromLink ?? '').toUpperCase());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ClaimResult | null>(null);
  const c = copy.invite;

  // A code from a link is kept, so it still counts if they make an account first.
  useEffect(() => {
    if (fromLink) keepInviteCode(fromLink);
  }, [fromLink]);

  const use = async () => {
    if (!code.trim() || busy) return;
    if (!signedIn) {
      await keepInviteCode(code);
      router.push({ pathname: '/remember', params: { from: 'invite' } });
      return;
    }
    setBusy(true);
    setResult(await claimInvite(code));
    setBusy(false);
  };

  const done = result === 'ok';
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen fit>
        <TopBar left={copy.brand} right={<Pill label={copy.common.close} onPress={() => (router.canGoBack() ? router.back() : router.replace('/scan'))} />} />
        <Stack gap={20}>
          <Lamp size={90} mood={busy ? 'think' : done ? 'happy' : result ? 'sad' : 'idle'} />
          <H1>{c.claimTitle}</H1>
          <Body>{signedIn ? c.claimSub : c.loggedOut}</Body>
          {done ? null : (
            <TextInput
              maxFontSizeMultiplier={FONT_CAP}
              value={code}
              onChangeText={(t) => {
                setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                setResult(null);
              }}
              maxLength={6}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel={c.placeholder}
              placeholder={c.placeholder}
              placeholderTextColor={theme.dim}
              onSubmitEditing={use}
              style={[styles.input, { backgroundColor: theme.tint, color: theme.text }]}
            />
          )}
          {result ? <Fine>{c.results[result]}</Fine> : null}
        </Stack>
        {done ? (
          <Cta label={copy.common.done} onPress={() => (router.canGoBack() ? router.back() : router.replace('/scan'))} />
        ) : (
          <Cta label={signedIn ? c.claim : c.logIn} disabled={busy || code.length < 6} onPress={use} />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: { height: 56, borderRadius: 18, paddingHorizontal: 18, fontFamily: fonts.semi, fontSize: 20, letterSpacing: 4 },
});
