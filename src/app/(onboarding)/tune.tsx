import { router } from 'expo-router';
import { TasteWords } from '../../components/TasteWords';
import { TUNE_SEEN } from '../../components/TunePrompt';
import { Body, Cta, H1, Pill, Screen, Stack, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { markSeen, useStore } from '../../state/store';

/** The first question, because it steers the picks the most: say outright what you love and what you'd rather have less of. */
export default function Tune() {
  const said = useStore((s) => Object.keys(s.profile.wants ?? {}).length > 0);
  const c = copy.tune;
  const next = () => {
    markSeen(TUNE_SEEN);
    router.replace('/rules');
  };
  return (
    <Screen scroll>
      <TopBar left={copy.brand} right={c.step} />
      <Stack gap={8}>
        <H1>{c.title}</H1>
        <Body>{c.sub}</Body>
      </Stack>
      <TasteWords />
      <Stack center>{said ? <Cta label={c.next} onPress={next} /> : <Pill label={c.skip} onPress={next} />}</Stack>
    </Screen>
  );
}
