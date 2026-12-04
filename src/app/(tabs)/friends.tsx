import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { Feature } from '../../components/Feature';
import { Floor } from '../../components/Floor';
import { Body, Fine, H1, Pill, Row, Screen, Stack } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';
import { demoMode } from '../../services/config';
import { CrewError, crews, refreshCrews, useCrews } from '../../services/crews';
import { useStore } from '../../state/store';
import { fonts, useTheme } from '../../theme';

type Open = null | 'new' | 'join';

function Tables() {
  const theme = useTheme();
  const account = useStore((s) => s.account);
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
    setOpen((o) => (o === what ? null : what));
    setText('');
    setNote('');
  };

  const submit = async () => {
    const value = text.trim();
    if (!value || busy) return;
    try {
      if (open === 'new') await crews.create(value);
      else {
        const id = await crews.join(value);
        if (id) router.push({ pathname: '/crew', params: { id } });
      }
      setOpen(null);
      setText('');
      setNote('');
    } catch (e) {
      setNote(c.errors[e instanceof CrewError ? e.kind : 'offline']);
    }
  };

  if (!signedIn) {
    return (
      <>
        <H1>{c.title}</H1>
        <Body>{c.loggedOutSub}</Body>
        <Floor crews={[]} you={you} onOpen={() => {}} onNew={() => router.push({ pathname: '/remember', params: { from: 'friends' } })} newLabel={c.newTable} />
        <Row>
          <Pill label={c.logIn} onPress={() => router.push({ pathname: '/remember', params: { from: 'friends' } })} />
        </Row>
      </>
    );
  }

  return (
    <>
      <H1>{c.title}</H1>
      <Body>{c.sub}</Body>
      <Floor crews={list} you={you} onOpen={(crew) => router.push({ pathname: '/crew', params: { id: crew.id } })} onNew={() => show('new')} newLabel={c.newTable} />
      {open ? (
        <Stack gap={10}>
          <Row gap={8}>
            <TextInput
              autoFocus
              value={text}
              onChangeText={setText}
              onSubmitEditing={submit}
              placeholder={open === 'new' ? c.namePlaceholder : c.codePlaceholder}
              placeholderTextColor={theme.dim}
              accessibilityLabel={open === 'new' ? c.newTable : c.join}
              autoCapitalize={open === 'join' ? 'characters' : 'sentences'}
              autoCorrect={false}
              returnKeyType="done"
              maxLength={open === 'new' ? 40 : 6}
              style={[styles.input, { borderColor: theme.line, color: theme.text }]}
            />
            <Pill label={open === 'new' ? c.set : c.joinGo} onPress={submit} disabled={text.trim() === '' || busy} />
          </Row>
          {note ? <Fine>{note}</Fine> : null}
        </Stack>
      ) : null}
      <Row wrap>
        {open !== 'new' ? <Pill label={c.newTable} onPress={() => show('new')} /> : null}
        {open !== 'join' ? <Pill label={c.join} onPress={() => show('join')} /> : null}
      </Row>
    </>
  );
}

export default function FriendsTab() {
  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <Feature name="friends">
        <Tables />
      </Feature>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, height: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, fontFamily: fonts.semi, fontSize: 15, letterSpacing: 0 },
});
