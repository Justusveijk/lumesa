import { router } from 'expo-router';
import { View } from 'react-native';
import { Body, Box, Caps, Chip, Fine, H1, H2, Pill, Row, Screen, Stack, TopBar } from '../components/ui';
import { TasteWords } from '../components/TasteWords';
import { copy } from '../copy/en';
import { fromNote, ingredient, swipedNo } from '../engine/ingredients';
import { leanings } from '../engine/taste';
import { allowDish, markSeen, setDislike, useStore } from '../state/store';
import { useTheme } from '../theme';

/** Once the question about their own words has been answered with a no, it stays away. */
const NOTE_ASKED = 'taste-note';

/** What you told Lumesa you love, what it noticed by itself, what you ticked as "not for me", and your food rules, all in one place. */
export default function Taste() {
  const theme = useTheme();
  const profile = useStore((s) => s.profile);
  const asked = useStore((s) => s.seen.includes(NOTE_ASKED));
  const c = copy.taste;
  const { likes, lessSo } = leanings(profile);
  const known = likes.length + lessSo.length > 0;
  const ticked = (profile.dislikes ?? []).map(ingredient).filter((i) => !!i);
  const swiped = swipedNo(profile);
  const wrote = asked ? [] : fromNote(profile);
  const tag = (label: string) => (
    <View key={label} style={{ minHeight: 34, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 17, borderWidth: 1, borderColor: theme.line, justifyContent: 'center' }}>
      <Fine style={{ color: theme.text }}>{label}</Fine>
    </View>
  );

  return (
    <Screen scroll>
      <TopBar left={copy.brand} right={<Pill label={c.back} onPress={() => router.back()} />} />
      <Stack gap={8}>
        <H1>{c.title}</H1>
        <Body>{c.sub}</Body>
      </Stack>

      <Box>
        <H2>{c.tuneTitle}</H2>
        <Body style={{ fontSize: 15 }}>{c.tuneSub}</Body>
        <TasteWords />
      </Box>

      {wrote.length > 0 ? (
        <Box>
          <H2>{c.noteTitle}</H2>
          <Body style={{ fontSize: 15 }}>{`“${profile.note}”`}</Body>
          <Fine>{c.noteAsk}</Fine>
          <Row wrap gap={8}>
            {wrote.map((i) => (
              <Chip key={i.id} small label={`+ ${i.name}`} onPress={() => setDislike(i.id, true)} />
            ))}
          </Row>
          <Row>
            <Pill label={c.noteNo} onPress={() => markSeen(NOTE_ASKED)} />
          </Row>
        </Box>
      ) : null}

      <Box>
        <H2>{c.no}</H2>
        {ticked.length + swiped.length === 0 ? <Body style={{ fontSize: 15 }}>{c.noEmpty}</Body> : null}
        <Row wrap gap={8}>
          {ticked.map((i) => (
            <Chip key={i.id} small on label={`${i.name}  ×`} accessibilityLabel={c.remove(i.name)} onPress={() => setDislike(i.id, false)} />
          ))}
          {swiped.map((d) => (
            <Chip key={`dish-${d.key}`} small on label={`${d.name}  ×`} accessibilityLabel={c.remove(d.name)} onPress={() => allowDish(d.key)} />
          ))}
        </Row>
        <Row>
          <Pill label={c.add} onPress={() => router.push('/dislikes')} />
        </Row>
      </Box>

      <Box>
        <H2>{c.noticed}</H2>
        <Body style={{ fontSize: 15 }}>{known ? c.noticedSub : c.unknown}</Body>
        {likes.length > 0 ? (
          <>
            <Caps style={{ paddingTop: 6 }}>{c.likes}</Caps>
            <Row wrap gap={8}>{likes.map((f) => tag(c.words[f]))}</Row>
          </>
        ) : null}
        {lessSo.length > 0 ? (
          <>
            <Caps style={{ paddingTop: 6 }}>{c.lessSo}</Caps>
            <Row wrap gap={8}>{lessSo.map((f) => tag(c.words[f]))}</Row>
          </>
        ) : null}
        <Row>
          <Pill label={known ? c.redo : c.start} onPress={() => router.push({ pathname: '/swipes', params: { redo: '1' } })} />
        </Row>
      </Box>

      <Box>
        <H2>{c.rules}</H2>
        {profile.rules.length > 0 ? <Row wrap gap={8}>{profile.rules.map(tag)}</Row> : <Body style={{ fontSize: 15 }}>{c.rulesNone}</Body>}
        <Row>
          <Pill label={c.rulesEdit} onPress={() => router.push({ pathname: '/rules', params: { edit: '1' } })} />
        </Row>
      </Box>
    </Screen>
  );
}
