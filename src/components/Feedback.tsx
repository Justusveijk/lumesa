import { router } from 'expo-router';
import { useState } from 'react';
import { copy } from '../copy/en';
import { giveVerdict, reopenVisit, type Visit } from '../state/store';
import { useTheme } from '../theme';
import { Lamp, type LampMood } from './Lamp';
import { Body, Box, Chip, H2, Pill, Row, Stack, Strong } from './ui';

/** "So, was I right?" Shown on You, and on the scan screen once the meal is probably over. */
export function Feedback({ visit }: { visit: Visit }) {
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
        <Stack gap={12}>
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
          <Row>
            <Pill
              label={`${c.notYet} · ${c.seePicks}`}
              onPress={() => {
                if (reopenVisit(visit.id)) router.push('/reveal');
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
