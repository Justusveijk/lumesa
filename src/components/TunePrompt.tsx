import { router } from 'expo-router';
import { copy } from '../copy/en';
import { markSeen, useStore } from '../state/store';
import { Body, Box, H2, Pill, Row } from './ui';

export const TUNE_SEEN = 'tune';

/** True for people who never told Lumesa what they love: everyone from before this was asked. */
export const useTunePrompt = () => useStore((s) => s.hydrated && !s.seen.includes(TUNE_SEEN) && Object.keys(s.profile.wants ?? {}).length === 0);

/** Asks once to make the picks personal. Opening it or "Not now" both put it away. */
export function TunePrompt() {
  const c = copy.tune;
  return (
    <Box>
      <H2>{c.promptTitle}</H2>
      <Body>{c.promptText}</Body>
      <Row wrap gap={8}>
        <Pill
          on
          label={c.open}
          onPress={() => {
            markSeen(TUNE_SEEN);
            router.push('/taste');
          }}
        />
        <Pill label={c.notNow} onPress={() => markSeen(TUNE_SEEN)} />
      </Row>
    </Box>
  );
}
