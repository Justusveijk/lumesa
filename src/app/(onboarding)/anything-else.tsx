import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput } from 'react-native';
import { Body, Caps, Chip, Cta, H1, H2, Pill, Row, Screen, Stack, TopBar, FONT_CAP } from '../../components/ui';
import { copy } from '../../copy/en';
import { mentioned } from '../../engine/ingredients';
import { getState, setDislike, setNote, useStore } from '../../state/store';
import { fonts, useTheme } from '../../theme';
import { pulseTo } from '../../nav';

export default function AnythingElse() {
  const theme = useTheme();
  const [text, setText] = useState(() => getState().profile.note);
  // From the first tap in the field the page makes itself small, so the words to tap stay above the keyboard.
  // It stays that way: growing back when the keyboard closes would move a word away from under a finger.
  const [typing, setTyping] = useState(false);
  const ticked = useStore((s) => s.profile.dislikes) ?? [];
  // Recognised while they type. A tap makes it count: "I love olives" shouldn't ban olives by itself.
  const found = mentioned(text).slice(0, 8);
  const done = (save: boolean) => {
    if (save) setNote(text);
    pulseTo(copy.pulse.done, '/remember', 3);
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen fit>
        <TopBar left={copy.brand} right={copy.anythingElse.step} />
        {typing ? (
          <H2>{copy.anythingElse.title}</H2>
        ) : (
          <Stack>
            <H1>{copy.anythingElse.title}</H1>
            <Body>{copy.anythingElse.sub}</Body>
          </Stack>
        )}
        <Stack>
          <Caps nativeID="noteLabel">{copy.anythingElse.label}</Caps>
          <TextInput
            maxFontSizeMultiplier={FONT_CAP}
            value={text}
            onChangeText={setText}
            multiline
            onFocus={() => setTyping(true)}
            maxLength={280}
            accessibilityLabelledBy="noteLabel"
            placeholder={copy.anythingElse.placeholder}
            placeholderTextColor={theme.dim}
            style={[styles.input, typing && styles.inputSmall, { backgroundColor: theme.tint, color: theme.text }]}
          />
          {found.length > 0 ? (
            <Stack gap={8}>
              <Caps>{copy.anythingElse.leaveOut}</Caps>
              <Row wrap gap={8}>
                {found.map((i) => (
                  <Chip key={i.id} small on={ticked.includes(i.id)} label={ticked.includes(i.id) ? `✓ ${i.name}` : i.name} onPress={() => setDislike(i.id, !ticked.includes(i.id))} />
                ))}
              </Row>
            </Stack>
          ) : null}
        </Stack>
        <Stack center>
          <Cta label={copy.anythingElse.cta} onPress={() => done(true)} />
          <Pill label={copy.anythingElse.skip} onPress={() => done(false)} />
        </Stack>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: { height: 150, borderRadius: 20, padding: 18, fontFamily: fonts.body, fontSize: 16, lineHeight: 23, letterSpacing: 0, textAlignVertical: 'top' },
  inputSmall: { height: 82 },
});
