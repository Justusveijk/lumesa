import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { TableRing } from '../components/Floor';
import { Sheet } from '../components/Sheet';
import { Body, Box, Caps, Chip, Cta, Divider, Fine, H1, H2, Pill, Row, Screen, Stack, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { CrewError, crews, dayLabel, dayTimes, inviteLink, isoDay, leader, leaderDay, MAX_SEATS, refreshCrews, seatName, useCrews, type Crew, type Day } from '../services/crews';
import { useStore } from '../state/store';
import { fonts, useTheme } from '../theme';
import { WHITE, WINE } from '../theme/colors';

type Tab = 'where' | 'when' | 'what';

/** One table: the chairs (tap the open one to invite), the plan, and the votes on where, when and what. */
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
        <TopBar left={<Pill label={copy.common.back} onPress={() => router.back()} />} right={crew ? copy.crew.count(crew.members.length) : undefined} />
        {crew ? <Table crew={crew} busy={busy} /> : loaded ? <Body>{copy.crew.gone}</Body> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** Opens the phone's own "new event" screen, filled in. Nothing is saved unless the person taps Add. */
async function addToCalendar(crew: Crew, place: string, day: Day, you: string): Promise<boolean> {
  // Loaded here, not at the top: Expo Go doesn't carry the calendar module.
  const Calendar = require('expo-calendar/legacy') as typeof import('expo-calendar/legacy');
  const { start, end } = dayTimes(day);
  const result = await Calendar.createEventInCalendarAsync({
    title: copy.crew.calendarTitle(crew.name, place),
    location: place,
    startDate: start,
    endDate: end,
    notes: copy.crew.calendarNotes(crew.members.map((m) => seatName(m, you)).join(', ')),
  });
  return Platform.OS === 'ios' ? result.action === 'saved' : true;
}

function Table({ crew, busy }: { crew: Crew; busy: boolean }) {
  const theme = useTheme();
  const you = useStore((s) => s.person.name) || 'You';
  const toTry = useStore((s) => s.toTry);
  const [tab, setTab] = useState<Tab>('where');
  const [text, setText] = useState('');
  const [sheet, setSheet] = useState<null | 'rename' | 'day'>(null);
  const [name, setName] = useState(crew.name);
  const [part, setPart] = useState<Day['part']>('evening');
  const [leaving, setLeaving] = useState(false);
  const [inCalendar, setInCalendar] = useState(false);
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

  const places = [...crew.places].sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
  const days = [...crew.days].sort((a, b) => b.votes - a.votes || a.day.localeCompare(b.day));
  const top = leader(crew);
  const topDay = leaderDay(crew);
  const dayText = (d: Day) => `${dayLabel(d.day)}, ${c.part[d.part]}`;
  const up = new Set(crew.places.map((p) => p.name.toLowerCase()));
  const suggestions = toTry.map((t) => t.place || t.name).filter((n, i, all) => !up.has(n.toLowerCase()) && all.indexOf(n) === i).slice(0, 6);
  // The next two weeks, minus days already up for this part of the day.
  const taken = new Set(crew.days.filter((d) => d.part === part).map((d) => d.day));
  const nextDays = Array.from({ length: 14 }, (_, i) => isoDay(new Date(Date.now() + i * 86400000))).filter((d) => !taken.has(d));
  const input = [styles.input, { borderColor: theme.line, color: theme.text }];
  const voteRow = (key: string, title: string, votes: number, label: string, mine: boolean, cta: [string, string], onVote: () => void) => (
    <View key={key}>
      <Divider />
      <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Strong>{title}</Strong>
          <Row gap={5}>
            {Array.from({ length: Math.min(votes, MAX_SEATS) }).map((_, i) => (
              <View key={i} style={[styles.vote, { backgroundColor: theme.lamp, shadowColor: theme.lamp }]} />
            ))}
            <Fine style={{ marginLeft: 3 }}>{label}</Fine>
          </Row>
        </View>
        <Pressable
          onPress={onVote}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ selected: mine }}
          style={[styles.voteBtn, mine ? { backgroundColor: theme.lamp, borderColor: theme.lamp } : { borderColor: theme.line }]}
        >
          <Text maxFontSizeMultiplier={1.2} style={[styles.voteText, { color: mine ? theme.lampInk : theme.text }]}>{mine ? cta[1] : cta[0]}</Text>
        </Pressable>
      </Row>
    </View>
  );

  return (
    <>
      <H1>{crew.name}</H1>

      <Stack center gap={14}>
        <TableRing crew={crew} size={150} you={you} onSeat={crew.members.length < MAX_SEATS ? invite : undefined} />
        <Row gap={8} wrap style={{ justifyContent: 'center' }}>
          <Pill label="−" accessibilityLabel={c.removeChair} onPress={() => run(() => crews.setSeats(crew.id, crew.seats - 1))} disabled={busy || crew.seats <= Math.max(2, crew.members.length)} />
          <Fine style={{ minWidth: 124, textAlign: 'center' }}>{c.chairs(crew.members.length, crew.seats)}</Fine>
          <Pill label="+" accessibilityLabel={c.addChair} onPress={() => run(() => crews.setSeats(crew.id, crew.seats + 1))} disabled={busy || crew.seats >= MAX_SEATS} />
        </Row>
        <Row gap={8} wrap style={{ justifyContent: 'center' }}>
          <Pill label={c.code(crew.code)} onPress={invite} />
          <Pill
            label={c.rename}
            onPress={() => {
              setName(crew.name);
              setSheet('rename');
            }}
          />
        </Row>
      </Stack>

      <Box>
        <Caps>{c.plan}</Caps>
        {top && topDay ? (
          <>
            <H2 style={{ fontSize: 20, lineHeight: 24 }}>{c.planLine(dayText(topDay), top.name)}</H2>
            <Row>
              <Pill
                label={inCalendar ? c.calendarDone : c.calendar}
                onPress={() =>
                  addToCalendar(crew, top.name, topDay, you)
                    .then((saved) => setInCalendar(saved))
                    .catch(() => setNote(c.calendarFail))
                }
              />
            </Row>
          </>
        ) : (
          <Fine>{c.planOpen}</Fine>
        )}
      </Box>

      <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: theme.soft }]}>
        {(['where', 'when', 'what'] as Tab[]).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} style={[styles.tab, tab === t && { backgroundColor: WINE }]}>
            <Text maxFontSizeMultiplier={1.2} style={[styles.tabText, { color: tab === t ? WHITE : theme.dim }]}>{c.tabs[t]}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'where' ? (
        <Stack gap={10}>
          <H2>{top ? c.leading(top.name) : places.length === 0 ? c.where : places[0].votes > 0 ? c.tie : c.whereVote}</H2>
          <View>{places.map((p) => voteRow(p.id, p.name, p.votes, c.votes(p.votes), p.mine, [c.vote, c.voted], () => run(() => crews.vote(p.id))))}</View>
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
        </Stack>
      ) : null}

      {tab === 'when' ? (
        <Stack gap={10}>
          <H2>{topDay ? c.whenLeading(dayLabel(topDay.day)) : days.length === 0 ? c.when : days[0].votes > 0 ? c.tie : c.whenVote}</H2>
          <View>{days.map((d) => voteRow(d.id, dayText(d), d.votes, c.canCount(d.votes), d.mine, [c.can, c.canDone], () => run(() => crews.voteDay(d.id))))}</View>
          <Row>
            <Pill label={`+ ${c.suggestDay}`} onPress={() => setSheet('day')} />
          </Row>
        </Stack>
      ) : null}

      {tab === 'what' ? (
        <Stack gap={10}>
          <H2>{c.what}</H2>
          <Body>{c.whatSub}</Body>
        </Stack>
      ) : null}

      {note ? <Fine>{note}</Fine> : null}

      <Row>
        <Pill label={leaving ? c.leaveSure : c.leave} onPress={() => (leaving ? run(() => crews.leave(crew.id)).then(() => router.back()) : setLeaving(true))} />
      </Row>

      <Sheet open={sheet === 'rename'} onClose={() => setSheet(null)}>
        <H2 style={{ fontSize: 26, lineHeight: 29 }}>{copy.friends.renameTitle}</H2>
        <TextInput autoFocus value={name} onChangeText={setName} maxLength={40} returnKeyType="done" accessibilityLabel={c.rename} style={[styles.sheetInput, { borderColor: theme.line, color: theme.text, backgroundColor: theme.bg }]} />
        <Cta tone="inverse" label={copy.friends.save} disabled={!name.trim() || busy} onPress={() => run(() => crews.rename(crew.id, name)).then(() => setSheet(null))} />
      </Sheet>

      <Sheet open={sheet === 'day'} onClose={() => setSheet(null)}>
        <H2 style={{ fontSize: 26, lineHeight: 29 }}>{c.suggestDay}</H2>
        <Row gap={8}>
          <Chip label={c.evening} on={part === 'evening'} onPress={() => setPart('evening')} />
          <Chip label={c.lunch} on={part === 'lunch'} onPress={() => setPart('lunch')} />
        </Row>
        <Row wrap gap={8}>
          {nextDays.map((d) => (
            <Pill key={d} label={dayLabel(d)} disabled={busy} onPress={() => run(() => crews.suggestDay(crew.id, d, part)).then(() => setSheet(null))} />
          ))}
        </Row>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, height: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, fontFamily: fonts.semi, fontSize: 15, letterSpacing: 0 },
  sheetInput: { height: 52, borderWidth: 1, borderRadius: 26, paddingHorizontal: 18, fontFamily: fonts.semi, fontSize: 16, letterSpacing: 0 },
  vote: { width: 9, height: 9, borderRadius: 4.5, shadowOpacity: 0.6, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  voteBtn: { height: 44, minWidth: 84, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  voteText: { fontFamily: fonts.bold, fontSize: 14 },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 26, gap: 4 },
  tab: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: fonts.bold, fontSize: 14 },
});
