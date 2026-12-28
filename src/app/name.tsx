import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput } from 'react-native';
import { Body, Caps, Cta, Fine, H1, Pill, Screen, Stack, TopBar, FONT_CAP } from '../components/ui';
import { copy } from '../copy/en';
import { getState, setPerson } from '../state/store';
import { fonts, useTheme } from '../theme';

export default function Name() {
  const theme = useTheme();
  const [name, setName] = useState(() => getState().person.name);
  const [handle, setHandle] = useState(() => (getState().person.handle ? `@${getState().person.handle}` : ''));
  const input = [styles.input, { backgroundColor: theme.tint, color: theme.text }];
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen fit>
        <TopBar left={copy.brand} right={<Pill label={copy.name.back} onPress={() => router.back()} />} />
        <Stack>
          <H1>{copy.name.title}</H1>
          <Body>{copy.name.sub}</Body>
        </Stack>
        <Stack>
          <Caps nativeID="firstLabel">{copy.name.first}</Caps>
          <TextInput maxFontSizeMultiplier={FONT_CAP} value={name} onChangeText={setName} maxLength={30} autoCapitalize="words" accessibilityLabelledBy="firstLabel" placeholder={copy.name.firstPlaceholder} placeholderTextColor={theme.dim} style={input} />
          <Caps nativeID="handleLabel" style={{ marginTop: 8 }}>{copy.name.handle}</Caps>
          <TextInput maxFontSizeMultiplier={FONT_CAP} value={handle} onChangeText={(t) => setHandle(`@${t.replace(/[@\s]/g, '').toLowerCase()}`)} onFocus={() => setHandle((h) => h || '@')} onBlur={() => setHandle((h) => (h === '@' ? '' : h))} maxLength={24} autoCapitalize="none" autoCorrect={false} accessibilityLabelledBy="handleLabel" placeholder={copy.name.handlePlaceholder} placeholderTextColor={theme.dim} style={input} />
        </Stack>
        <Stack center>
          <Cta
            label={copy.name.cta}
            onPress={() => {
              setPerson(name, handle);
              router.back();
            }}
          />
          <Fine>{copy.name.note}</Fine>
        </Stack>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: { height: 56, borderRadius: 18, paddingHorizontal: 18, fontFamily: fonts.semi, fontSize: 16, letterSpacing: 0 },
});
