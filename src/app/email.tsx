import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { Body, Cta, Fine, H1, Pill, Row, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { auth, BadCode } from '../services/auth';
import { finishOnboarding, setAccount } from '../state/store';
import { fonts, useTheme } from '../theme';

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/** Sign in with a one-time code by email. Works in Expo Go, no Apple or Google needed. */
export default function Email() {
  const theme = useTheme();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const c = copy.email;

  const send = async () => {
    if (!looksLikeEmail(email)) return setProblem(c.badEmail);
    setBusy(true);
    setProblem('');
    try {
      await auth.sendEmailCode(email);
      setSent(true);
    } catch {
      setProblem(c.failed);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setProblem('');
    try {
      setAccount(await auth.verifyEmailCode(email, code));
      finishOnboarding();
      // Back to wherever they came from: the paywall, You, or the end of onboarding.
      if (router.canDismiss()) router.dismissAll();
      if (!from) router.replace('/scan');
      else router.replace(from === 'paywall' ? '/paywall' : '/you');
    } catch (e) {
      setProblem(e instanceof BadCode ? c.badCode : c.failed);
    } finally {
      setBusy(false);
    }
  };

  const input = [styles.input, { borderColor: theme.line, color: theme.text }];

  return (
    <Screen>
      <TopBar left={copy.brand} right={<Pill label={c.back} onPress={() => router.back()} />} />
      {!sent ? (
        <Stack>
          <H1>{c.title}</H1>
          <Body>{c.sub}</Body>
          <TextInput
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={send}
            placeholder={c.placeholder}
            placeholderTextColor={theme.dim}
            accessibilityLabel={c.placeholder}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            autoFocus
            style={input}
          />
          {problem ? <Fine>{problem}</Fine> : null}
        </Stack>
      ) : (
        <Stack>
          <H1>{c.codeTitle}</H1>
          <Body>{c.codeSub(email.trim())}</Body>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
            onSubmitEditing={verify}
            placeholder={c.codePlaceholder}
            placeholderTextColor={theme.dim}
            accessibilityLabel={c.codePlaceholder}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            autoFocus
            style={[input, styles.code]}
          />
          {problem ? <Fine>{problem}</Fine> : null}
          <Row wrap>
            <Pill label={c.resend} disabled={busy} onPress={send} />
            <Pill
              label={c.other}
              onPress={() => {
                setSent(false);
                setCode('');
                setProblem('');
              }}
            />
          </Row>
        </Stack>
      )}
      <Stack>
        {!sent ? (
          <Cta label={c.send} disabled={busy || email.trim() === ''} onPress={send} />
        ) : (
          <Cta label={c.verify} disabled={busy || code.length !== 6} onPress={verify} />
        )}
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { height: 56, borderWidth: 2, borderRadius: 18, paddingHorizontal: 18, fontFamily: fonts.semi, fontSize: 17 },
  code: { fontSize: 24, letterSpacing: 8, textAlign: 'center' },
});
