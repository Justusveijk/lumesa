import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { copy } from '../copy/en';
import { plateNames } from '../engine/lines';
import { platesOf } from '../engine/taste';
import { cancelVerdictReminder } from '../services/push';
import { giveVerdict, reopenVisit, setLooked, type Visit } from '../state/store';
import { useTheme } from '../theme';
import type { LampMood } from './Lamp';
import { Body, Box, Chip, H2, Pill, Row, Stack, Strong } from './ui';

/** "So, was I right?" Shown on You, and on the scan screen once the meal is probably over. */
export function Feedback({ visit, onMood }: { visit: Visit; onMood?: (mood: LampMood) => void }) {
  const theme = useTheme();
  const [stage, setStage] = useState<'ask' | 'why' | 'drink' | 'yes' | 'no'>('ask');
  const answer = useRef<{ right: boolean; reason?: string }>({ right: true });
  const c = copy.you.feedback;
  const chosen = visit.picks[visit.chosen] ?? visit.picks[0];
  const dish = plateNames(platesOf(chosen));
  const drink = chosen.pairing?.name;

  // Records the answer once the lamp has had its moment.
  const finish = (took?: boolean) => {
    const { right, reason } = answer.current;
    setStage(right ? 'yes' : 'no');
    cancelVerdictReminder(visit.id);
    setTimeout(() => giveVerdict(visit.id, right, reason, took), 1400);
  };
  const judged = (right: boolean, reason?: string) => {
    answer.current = { right, reason };
    // 'The place, not the pick' isn't about the food, so the drink question would be odd.
    if (drink && reason !== c.whys[c.whys.length - 1]) setStage('drink');
    else finish();
  };
  // The lamp at the top of the page reacts to the answer.
  const mood: LampMood = stage === 'yes' ? 'happy' : stage === 'why' ? 'sad' : stage === 'no' ? 'pop' : 'idle';
  useEffect(() => onMood?.(mood), [mood, onMood]);
  return (
    <Box>
      <H2>{c.title}</H2>
      <Body>{visit.place ? c.about(dish, visit.place) : c.aboutNoPlace(dish)}</Body>
      {stage === 'ask' ? (
        <Stack gap={12}>
          <Row>
            <Chip label={c.no} onPress={() => setStage('why')} />
            <Chip
              label={c.yes}
              on
              onPress={() => judged(true)}
            />
          </Row>
          <Row wrap gap={8}>
            <Pill
              label={c.notYet}
              accessibilityHint={copy.you.pastHint}
              onPress={() => {
                if (reopenVisit(visit.id)) router.push('/reveal');
              }}
            />
            <Pill
              label={c.didntGo}
              accessibilityHint={copy.reveal.justLookingHint}
              onPress={() => {
                cancelVerdictReminder(visit.id);
                setLooked(visit.id, true);
              }}
            />
          </Row>
        </Stack>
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
                onPress={() => judged(false, w)}
              />
            ))}
          </Row>
        </Stack>
      ) : null}
      {stage === 'drink' && drink ? (
        <Stack gap={10}>
          <Strong>{c.drinkTitle(drink)}</Strong>
          <Row>
            <Chip small label={c.drinkNo} onPress={() => finish(false)} />
            <Chip small label={c.drinkYes} on onPress={() => finish(true)} />
          </Row>
        </Stack>
      ) : null}
      {stage === 'yes' || stage === 'no' ? <H2 style={{ color: theme.link }}>{stage === 'yes' ? c.thanksYes : c.thanksNo}</H2> : null}
    </Box>
  );
}
