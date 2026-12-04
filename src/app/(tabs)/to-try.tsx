import { useState } from 'react';
import { Share, StyleSheet, TextInput, View } from 'react-native';
import { Feature } from '../../components/Feature';
import { Body, Divider, Fine, H1, Pill, Row, Screen, Strong } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';
import { removeToTry, toggleToTry, useStore } from '../../state/store';
import { fonts, useTheme } from '../../theme';

function List() {
  const theme = useTheme();
  const toTry = useStore((s) => s.toTry);
  const [text, setText] = useState('');
  const c = copy.toTry;
  const add = () => {
    toggleToTry({ name: text });
    setText('');
  };
  return (
    <>
      <H1>{c.title}</H1>
      <Body>{c.sub}</Body>
      <Fine>{c.together}</Fine>
      <Row gap={8}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          placeholder={c.placeholder}
          placeholderTextColor={theme.dim}
          accessibilityLabel={c.placeholder}
          returnKeyType="done"
          maxLength={60}
          style={[styles.input, { borderColor: theme.line, color: theme.text }]}
        />
        <Pill label={c.add} onPress={add} disabled={text.trim() === ''} />
      </Row>
      {toTry.length === 0 ? <Fine>{c.empty}</Fine> : null}
      {toTry.length > 0 ? (
        <Row>
          <Pill
            label={c.share}
            onPress={() =>
              Share.share({ message: [c.shareTitle, ...toTry.map((t) => `• ${t.place && t.place !== t.name ? `${t.name} (${t.place})` : t.name}`)].join('\n') }).catch(() => {})
            }
          />
        </Row>
      ) : null}
      <View>
        {toTry.map((t) => (
          <View key={t.id}>
            <Divider />
            <Row style={{ justifyContent: 'space-between', paddingVertical: 14 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{t.name}</Strong>
                {t.place ? <Fine>{c.at(t.place)}</Fine> : null}
              </View>
              <Pill label={c.done} onPress={() => removeToTry(t.id)} />
            </Row>
          </View>
        ))}
      </View>
    </>
  );
}

export default function ToTryTab() {
  const on = useStore((s) => s.features.toTry !== 'off');
  return (
    <Screen scroll edges={['top']} style={[{ paddingBottom: BAR_SPACE + 24 }, !on && { justifyContent: 'center' }]}>
      <Feature name="toTry">
        <List />
      </Feature>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, height: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, fontFamily: fonts.semi, fontSize: 15, letterSpacing: 0 },
});
