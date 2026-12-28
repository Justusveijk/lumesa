import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Body, Cta, Fine, H1, Pill, Row, Screen, Stack, TopBar, FONT_CAP } from '../components/ui';
import { copy } from '../copy/en';
import { auth, BadCode } from '../services/auth';
import { finishOnboarding, getState, setAccount } from '../state/store';
import { fonts, useTheme } from '../theme';

/** Supabase sends 6 to 10 digits, depending on the project's 'Email OTP length' setting. */
const MIN_CODE = 6;
const MAX_CODE = 10;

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

  const verify = async (value = code) => {
    if (busy || value.length < MIN_CODE) return;
    setBusy(true);
    setProblem('');
    try {
      setAccount(await auth.verifyEmailCode(email, value));
      finishOnboarding();
      // Back to wherever they came from: the paywall, You, or the end of onboarding.
      if (router.canDismiss()) router.dismissAll();
      if (!from) router.replace('/scan');
      else router.replace(from === 'paywall' ? '/paywall' : from === 'friends' || from === 'join' ? '/friends' : '/you');
      // Friends see your first letter at the table: ask for a name while they're here.
      if (!getState().person.name) router.push('/name');
    } catch (e) {
      setProblem(e instanceof BadCode ? c.badCode : c.failed);
    } finally {
      setBusy(false);
    }
  };

  const input = [styles.input, { backgroundColor: theme.tint, color: theme.text }];

  return (
    <Screen spread={false}>
      <TopBar left={copy.brand} right={<Pill label={c.back} onPress={() => router.back()} />} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 24, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          {!sent ? (
            <Stack>
              <H1>{c.title}</H1>
              <Body>{c.sub}</Body>
              <TextInput
                maxFontSizeMultiplier={FONT_CAP}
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
              <Cta label={c.send} disabled={busy || email.trim() === ''} onPress={send} />
            </Stack>
          ) : (
            <Stack>
              <H1>{c.codeTitle}</H1>
              <Body>{c.codeSub(email.trim())}</Body>
              <TextInput
                maxFontSizeMultiplier={FONT_CAP}
                value={code}
                onChangeText={(t) => {
                  const next = t.replace(/\D/g, '').slice(0, MAX_CODE);
                  setCode(next);
                  // A code pasted or filled in from Mail arrives all at once: log straight in.
                  if (next.length >= MIN_CODE && next.length - code.length > 1) verify(next);
                }}
                onSubmitEditing={() => verify()}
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
              <Cta label={c.verify} disabled={busy || code.length < MIN_CODE} onPress={() => verify()} />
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
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { height: 56, borderRadius: 18, paddingHorizontal: 18, fontFamily: fonts.semi, fontSize: 17, letterSpacing: 0 },
  code: { fontSize: 24, letterSpacing: 6, textAlign: 'center' },
});
