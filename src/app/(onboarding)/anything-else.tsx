import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput } from 'react-native';
import { Body, Caps, Cta, H1, Pill, Screen, Stack, TopBar, FONT_CAP } from '../../components/ui';
import { copy } from '../../copy/en';
import { getState, setNote } from '../../state/store';
import { fonts, useTheme } from '../../theme';
import { pulseTo } from '../../nav';

export default function AnythingElse() {
  const theme = useTheme();
  const [text, setText] = useState(() => getState().profile.note);
  const done = (save: boolean) => {
    if (save) setNote(text);
    pulseTo(copy.pulse.done, '/remember', 3);
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen fit>
        <TopBar left={copy.brand} right={copy.anythingElse.step} />
        <Stack>
          <H1>{copy.anythingElse.title}</H1>
          <Body>{copy.anythingElse.sub}</Body>
        </Stack>
        <Stack>
          <Caps nativeID="noteLabel">{copy.anythingElse.label}</Caps>
          <TextInput
            maxFontSizeMultiplier={FONT_CAP}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={280}
            accessibilityLabelledBy="noteLabel"
            placeholder={copy.anythingElse.placeholder}
            placeholderTextColor={theme.dim}
            style={[styles.input, { backgroundColor: theme.tint, color: theme.text }]}
          />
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
});
