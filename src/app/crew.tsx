import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Share, StyleSheet, TextInput, View } from 'react-native';
import { TableRing } from '../components/Floor';
import { Body, Caps, Divider, Fine, H1, H2, Pill, Row, Screen, Stack, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { CrewError, crews, inviteLink, leader, refreshCrews, useCrews, type Crew } from '../services/crews';
import { useStore } from '../state/store';
import { fonts, useTheme } from '../theme';

/** One table: who sits there (tap the open seat to invite), and the vote on where to go. */
export default function CrewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { crews: list, loaded, busy } = useCrews();
  const crew = list.find((x) => x.id === id);

  useEffect(() => {
    if (!loaded) refreshCrews();
  }, [loaded]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll>
        <TopBar left={copy.brand} right={<Pill label={copy.common.back} onPress={() => router.back()} />} />
        {crew ? <Table crew={crew} busy={busy} /> : loaded ? <Body>{copy.crew.gone}</Body> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Table({ crew, busy }: { crew: Crew; busy: boolean }) {
  const theme = useTheme();
  const you = useStore((s) => s.person.name) || 'You';
  const toTry = useStore((s) => s.toTry);
  const [text, setText] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(crew.name);
  const [leaving, setLeaving] = useState(false);
  const [note, setNote] = useState('');
  const c = copy.crew;

  const run = async (fn: () => Promise<unknown>) => {
    try {
      setNote('');
      await fn();
    } catch (e) {
      setNote(copy.friends.errors[e instanceof CrewError ? e.kind : 'offline']);
    }
  };

  const invite = () => Share.share({ message: c.inviteMessage(crew.name, crew.code, inviteLink(crew)) }).catch(() => {});
  const add = (place: string) => run(() => crews.suggest(crew.id, place)).then(() => setText(''));

  const sorted = [...crew.places].sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
  const top = leader(crew);
  const tied = !top && sorted.length > 1 && sorted[0].votes > 0;
  const up = new Set(crew.places.map((p) => p.name.toLowerCase()));
  const suggestions = toTry.map((t) => t.place || t.name).filter((n, i, all) => !up.has(n.toLowerCase()) && all.indexOf(n) === i).slice(0, 6);
  const input = [styles.input, { borderColor: theme.line, color: theme.text }];

  return (
    <>
      {renaming ? (
        <Row gap={8}>
          <TextInput autoFocus value={name} onChangeText={setName} maxLength={40} style={input} accessibilityLabel={c.rename} returnKeyType="done" />
          <Pill
            label={c.renameGo}
            disabled={!name.trim() || busy}
            onPress={() => run(() => crews.rename(crew.id, name)).then(() => setRenaming(false))}
          />
        </Row>
      ) : (
        <H1>{crew.name}</H1>
      )}

      <Stack center gap={6}>
        <TableRing crew={crew} size={150} you={you} onSeat={crew.members.length < 12 ? invite : undefined} />
        <Fine center>{c.seats(crew.members.length)}</Fine>
        <Pill label={c.code(crew.code)} onPress={invite} />
      </Stack>

      <Stack gap={10}>
        <Caps>{c.where}</Caps>
        <H2>{top ? c.leading(top.name) : tied ? c.tie : c.whereSub}</H2>
        <View>
          {sorted.map((p) => (
            <View key={p.id}>
              <Divider />
              <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Strong>{p.name}</Strong>
                  <Row gap={4}>
                    {Array.from({ length: Math.min(p.votes, 12) }).map((_, i) => (
                      <View key={i} style={[styles.vote, { backgroundColor: theme.lamp }]} />
                    ))}
                    <Fine style={{ marginLeft: 4 }}>{c.votes(p.votes)}</Fine>
                  </Row>
                </View>
                <Pill label={p.mine ? c.voted : c.vote} onPress={() => run(() => crews.vote(p.id))} disabled={busy} />
              </Row>
            </View>
          ))}
        </View>
        <Row gap={8}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => text.trim() && add(text)}
            placeholder={c.addPlaceholder}
            placeholderTextColor={theme.dim}
            accessibilityLabel={c.addPlaceholder}
            maxLength={60}
            returnKeyType="done"
            style={input}
          />
          <Pill label={c.add} onPress={() => add(text)} disabled={!text.trim() || busy} />
        </Row>
        {suggestions.length ? (
          <Stack gap={8}>
            <Fine>{c.fromList}</Fine>
            <Row wrap gap={8}>
              {suggestions.map((s) => (
                <Pill key={s} label={`+ ${s}`} onPress={() => add(s)} disabled={busy} />
              ))}
            </Row>
          </Stack>
        ) : null}
        {note ? <Fine>{note}</Fine> : null}
      </Stack>

      <Row wrap>
        {!renaming ? <Pill label={c.rename} onPress={() => setRenaming(true)} /> : null}
        <Pill
          label={leaving ? c.leaveSure : c.leave}
          onPress={() => (leaving ? run(() => crews.leave(crew.id)).then(() => router.back()) : setLeaving(true))}
        />
      </Row>
    </>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, height: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, fontFamily: fonts.semi, fontSize: 15, letterSpacing: 0 },
  vote: { width: 8, height: 8, borderRadius: 4 },
});
