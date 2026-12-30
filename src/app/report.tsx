import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, StyleSheet, TextInput } from 'react-native';
import { Body, Caps, Chip, Cta, Fine, H1, Pill, Row, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { config } from '../services/config';
import { crews, refreshCrews, seatName, useCrews, type Crew } from '../services/crews';
import { REASONS, sendReport, type Reason } from '../services/reports';
import { fonts, useTheme } from '../theme';

/** Report a table, or someone at it. Opened from the bottom of the table's page. */
export default function ReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { crews: list, loaded } = useCrews();
  const crew = list.find((x) => x.id === id);

  useEffect(() => {
    if (!loaded) refreshCrews();
  }, [loaded]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Screen scroll>
        <TopBar left={<Pill label={copy.common.back} onPress={() => router.back()} />} />
        {crew ? <Report crew={crew} /> : loaded ? <Body>{copy.crew.gone}</Body> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Report({ crew }: { crew: Crew }) {
  const theme = useTheme();
  const c = copy.report;
  const others = crew.members.filter((m) => !m.me);
  const [personId, setPersonId] = useState<string | null>(null);
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState('');
  const [step, setStep] = useState<'form' | 'sending' | 'failed' | 'sent'>('form');
  const [note, setNote] = useState('');

  const send = async () => {
    if (!reason) return;
    setStep('sending');
    try {
      await sendReport({ crewId: crew.id, personId, reason, details });
      setStep('sent');
    } catch {
      setStep('failed');
    }
  };

  const email = () => {
    const person = others.find((m) => m.id === personId);
    const body = c.emailBody(person ? seatName(person, '') : c.table, crew.name, crew.code, reason ? c.reasons[reason] : '', details.trim());
    Linking.openURL(`mailto:${config.contactEmail}?subject=${encodeURIComponent(c.emailSubject)}&body=${encodeURIComponent(body)}`).catch(() => setNote(c.emailFail(config.contactEmail)));
  };

  const leave = () =>
    crews
      .leave(crew.id)
      .then(() => router.dismissTo('/friends'))
      .catch(() => setNote(copy.friends.errors.offline));

  if (step === 'sent') {
    return (
      <>
        <H1>{c.sentTitle}</H1>
        <Body>{c.sentSub}</Body>
        <Cta label={c.done} onPress={() => router.back()} />
        <Row>
          <Pill label={copy.crew.leave} onPress={leave} />
        </Row>
        {note ? <Fine>{note}</Fine> : null}
      </>
    );
  }

  return (
    <>
      <Stack>
        <H1>{c.title}</H1>
        <Body>{c.sub}</Body>
      </Stack>
      {others.length ? (
        <Stack>
          <Caps>{c.who}</Caps>
          <Row wrap gap={8}>
            <Chip label={c.table} on={personId === null} onPress={() => setPersonId(null)} />
            {others.map((m) => (
              <Chip key={m.id} label={seatName(m, '')} on={personId === m.id} onPress={() => setPersonId(m.id)} />
            ))}
          </Row>
        </Stack>
      ) : null}
      <Stack>
        <Caps>{c.why}</Caps>
        <Row wrap gap={8}>
          {REASONS.map((r) => (
            <Chip key={r} label={c.reasons[r]} on={reason === r} onPress={() => setReason(r)} />
          ))}
        </Row>
      </Stack>
      <Stack>
        <Caps nativeID="detailsLabel">{c.more}</Caps>
        <TextInput
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={500}
          maxFontSizeMultiplier={1.15}
          accessibilityLabelledBy="detailsLabel"
          placeholder={c.morePlaceholder}
          placeholderTextColor={theme.dim}
          style={[styles.input, { backgroundColor: theme.tint, color: theme.text }]}
        />
      </Stack>
      <Stack>
        <Cta label={step === 'sending' ? c.sending : c.send} disabled={!reason || step === 'sending'} onPress={send} />
        {step === 'failed' ? (
          <>
            <Fine>{c.failed}</Fine>
            <Row>
              <Pill label={c.email} onPress={email} />
            </Row>
          </>
        ) : null}
        {note ? <Fine>{note}</Fine> : null}
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 110, borderRadius: 18, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14, textAlignVertical: 'top', fontFamily: fonts.semi, fontSize: 16, letterSpacing: 0 },
});
