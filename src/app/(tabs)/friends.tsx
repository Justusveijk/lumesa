import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { Feature } from '../../components/Feature';
import { Floor } from '../../components/Floor';
import { Intro, Sheet } from '../../components/Sheet';
import { Body, Chip, Cta, Fine, H1, H2, Pill, Row, Screen, FONT_CAP } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';
import { demoMode } from '../../services/config';
import { CrewError, crews, refreshCrews, statusOf, useCrews } from '../../services/crews';
import { useStore } from '../../state/store';
import { fonts, useTheme } from '../../theme';

type Open = null | 'new' | 'join';

/** Your tables on a dark floor in the fog. Tap one to sit down, tap a dark spot to set a new one. */
function Tables() {
  const theme = useTheme();
  const account = useStore((s) => s.account);
  const hasName = useStore((s) => !!s.person.name);
  const you = useStore((s) => s.person.name) || 'You';
  const { crews: list, busy } = useCrews();
  const [open, setOpen] = useState<Open>(null);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const c = copy.friends;
  const signedIn = demoMode || !!account;

  useFocusEffect(
    useCallback(() => {
      if (signedIn) refreshCrews();
    }, [signedIn]),
  );

  const show = (what: Open) => {
    setOpen(what);
    setText('');
    setNote('');
  };
  const logIn = () => router.push({ pathname: '/remember', params: { from: 'friends' } });

  const submit = async () => {
    const value = text.trim();
    if (!value || busy) return;
    try {
      if (open === 'new') await crews.create(value);
      else {
        const id = await crews.join(value);
        if (id) router.push({ pathname: '/crew', params: { id } });
      }
      show(null);
    } catch (e) {
      setNote(c.errors[e instanceof CrewError ? e.kind : 'offline']);
    }
  };

  return (
    <>
      {/* On a narrow phone the button drops below, so the title never breaks inside a word. */}
      <Row wrap style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <H1 style={{ flex: 1, minWidth: 170 }}>{c.title}</H1>
        <Pill label={c.join} onPress={signedIn ? () => show('join') : logIn} />
      </Row>
      {signedIn ? null : <Body>{c.loggedOutSub}</Body>}
      {signedIn && !hasName ? (
        <Row wrap>
          <Fine style={{ flex: 1 }}>{c.noName}</Fine>
          <Pill label={c.addName} onPress={() => router.push('/name')} />
        </Row>
      ) : null}
      <Floor
        crews={signedIn ? list : []}
        you={you}
        status={(crew) => statusOf(crew, c.status)}
        onOpen={(crew) => router.push({ pathname: '/crew', params: { id: crew.id } })}
        onNew={signedIn ? () => show('new') : logIn}
        setLabel={c.set}
      />
      {signedIn ? null : <Cta label={c.logIn} onPress={logIn} />}

      <Sheet open={open !== null} onClose={() => show(null)}>
        <H2 style={{ fontSize: 26, lineHeight: 29 }}>{open === 'join' ? c.joinTitle : c.nameTitle}</H2>
        <TextInput
          maxFontSizeMultiplier={FONT_CAP}
          autoFocus
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder={open === 'join' ? c.codePlaceholder : c.namePlaceholder}
          placeholderTextColor={theme.dim}
          accessibilityLabel={open === 'join' ? c.joinTitle : c.nameTitle}
          autoCapitalize={open === 'join' ? 'characters' : 'sentences'}
          autoCorrect={false}
          returnKeyType="done"
          maxLength={open === 'join' ? 6 : 40}
          style={[styles.input, { color: theme.text, backgroundColor: theme.bg }]}
        />
        {open === 'new' ? (
          <Row wrap gap={8}>
            {c.ideas.map((idea) => (
              <Chip key={idea} small label={idea} on={text === idea} onPress={() => setText(idea)} />
            ))}
          </Row>
        ) : null}
        {note ? <Fine>{note}</Fine> : null}
        <Cta tone="inverse" label={open === 'join' ? c.joinGo : c.light} onPress={submit} disabled={text.trim() === '' || busy} />
      </Sheet>
    </>
  );
}

export default function FriendsTab() {
  const on = useStore((s) => s.features.friends !== 'off');
  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <Feature name="friends">
        <Tables />
      </Feature>
      {on ? <Intro id="friends" label={copy.intro.friends.label} title={copy.intro.friends.title} text={copy.intro.friends.text} cta={copy.intro.cta} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { height: 52, borderRadius: 26, paddingHorizontal: 18, fontFamily: fonts.semi, fontSize: 16, letterSpacing: 0 },
});
