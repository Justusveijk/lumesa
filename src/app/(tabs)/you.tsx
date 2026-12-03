import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Lamp, type LampMood } from '../../components/Lamp';
import { Body, Box, Caps, Chip, Divider, Fine, H1, H2, Pill, Row, Screen, Stack, Stat, Strong, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { tasteTitle } from '../../engine/lines';
import { lampLevel } from '../../engine/taste';
import { BAR_SPACE } from '../../nav';
import { providerName } from '../../services/auth';
import { giveVerdict, resetTaste, stats, useStore, type Visit } from '../../state/store';
import { useTheme } from '../../theme';

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

function Feedback({ visit }: { visit: Visit }) {
  const theme = useTheme();
  const [stage, setStage] = useState<'ask' | 'why' | 'yes' | 'no'>('ask');
  const dish = (visit.picks[visit.chosen] ?? visit.picks[0]).dish;
  const mood: LampMood = stage === 'yes' ? 'happy' : stage === 'why' ? 'sad' : stage === 'no' ? 'pop' : 'idle';
  const c = copy.you.feedback;
  return (
    <Box>
      <Row style={{ justifyContent: 'space-between' }}>
        <H2 style={{ flex: 1 }}>{c.title}</H2>
        <Lamp size={38} mood={mood} />
      </Row>
      <Body>{visit.place ? c.about(dish.name, visit.place) : c.aboutNoPlace(dish.name)}</Body>
      {stage === 'ask' ? (
        <Row>
          <Chip label={c.no} onPress={() => setStage('why')} />
          <Chip
            label={c.yes}
            on
            onPress={() => {
              setStage('yes');
              // Let the lamp have its moment before the card goes away.
              setTimeout(() => giveVerdict(visit.id, true), 1400);
            }}
          />
        </Row>
      ) : null}
      {stage === 'why' ? (
        <Stack gap={10}>
          <Strong>{c.whyTitle}</Strong>
          <Row wrap gap={8}>
            {c.whys.map((w) => (
              <Chip
                key={w}
                small
                label={w}
                onPress={() => {
                  setStage('no');
                  setTimeout(() => giveVerdict(visit.id, false, w), 1400);
                }}
              />
            ))}
          </Row>
        </Stack>
      ) : null}
      {stage === 'yes' || stage === 'no' ? <H2 style={{ color: theme.link }}>{stage === 'yes' ? c.thanksYes : c.thanksNo}</H2> : null}
    </Box>
  );
}

export default function You() {
  const theme = useTheme();
  const profile = useStore((s) => s.profile);
  const visits = useStore((s) => s.visits);
  const account = useStore((s) => s.account);
  const person = useStore((s) => s.person);
  const [help, setHelp] = useState(false);
  const level = lampLevel(profile);
  const st = stats(visits);
  const toJudge = visits.find((v) => !v.verdict);
  const h = copy.you.statsHelp;

  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <TopBar left={person.name || copy.you.title} right={account ? (person.handle ? `@${person.handle}` : providerName[account.provider]) : copy.you.guest} />

      <Row gap={16}>
        <Lamp size={64} level={level} />
        <View style={{ flex: 1, gap: 4 }}>
          <Caps>{copy.you.lampLabel}</Caps>
          <Body style={{ fontSize: 14, lineHeight: 20 }}>{copy.you.lampLevels[level - 1]}</Body>
        </View>
      </Row>

      <Stack gap={8}>
        <Caps>{copy.you.tasteLabel}</Caps>
        <H1>{tasteTitle(profile)}</H1>
        <Body>{st.judged === 0 ? copy.you.scoreNone : copy.you.score(st.right, st.judged)}</Body>
      </Stack>

      <Stack center>
        <Row gap={12}>
          <Stat value={String(st.visited)} label={copy.you.stats.visited} />
          <Stat value={String(st.first)} label={copy.you.stats.first} />
          <Stat value={String(st.wildcards)} label={copy.you.stats.wildcards} />
        </Row>
        <Pill label={copy.you.statsToggle} onPress={() => setHelp((v) => !v)} />
        {help ? (
          <Box style={{ alignSelf: 'stretch' }}>
            {[h.visited, h.first, h.wildcards].map(([title, text]) => (
              <Body key={title} style={{ fontSize: 14, lineHeight: 20 }}>
                <Strong style={{ fontSize: 14 }}>{title} </Strong>
                {text}
              </Body>
            ))}
          </Box>
        ) : null}
      </Stack>

      {toJudge ? <Feedback key={toJudge.id} visit={toJudge} /> : null}

      <View>
        <Caps style={{ paddingBottom: 10 }}>{copy.you.past}</Caps>
        {visits.length === 0 ? <Fine>{copy.you.pastEmpty}</Fine> : null}
        {visits.slice(0, 5).map((v) => (
          <View key={v.id}>
            <Divider />
            <Row style={{ justifyContent: 'space-between', paddingVertical: 14 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{(v.picks[v.chosen] ?? v.picks[0]).dish.name}</Strong>
                {v.place ? <Fine>{v.place}</Fine> : null}
              </View>
              <Fine>{when(v.date)}</Fine>
            </Row>
          </View>
        ))}
      </View>

      <Box>
        <Caps>{copy.you.palateLabel}</Caps>
        <H2>{copy.you.palateTitle}</H2>
        <Body style={{ fontSize: 15, lineHeight: 21 }}>{copy.you.palateSub}</Body>
        <Row wrap gap={8}>
          {copy.you.cuisines.map((c) => (
            <View key={c} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: theme.line, justifyContent: 'center' }}>
              <Fine style={{ color: theme.text }}>{c}</Fine>
            </View>
          ))}
        </Row>
      </Box>

      <Row wrap>
        <Pill
          label={copy.you.redoTaste}
          onPress={() => {
            resetTaste();
            router.push({ pathname: '/swipes', params: { redo: '1' } });
          }}
        />
        <Pill label={copy.you.editRules} onPress={() => router.push({ pathname: '/rules', params: { edit: '1' } })} />
        {account ? <Pill label={copy.you.addName} onPress={() => router.push('/name')} /> : null}
        {!account ? <Pill label={copy.you.logIn} onPress={() => router.push({ pathname: '/remember', params: { from: 'you' } })} /> : null}
        <Pill label={copy.you.settings} onPress={() => router.push('/settings')} />
      </Row>
    </Screen>
  );
}
