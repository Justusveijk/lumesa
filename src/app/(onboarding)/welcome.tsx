import { Lamp } from '../../components/Lamp';
import { router } from 'expo-router';
import { Body, Cta, Fine, H1, Pill, Screen, Stack, TopBar, useCompact } from '../../components/ui';
import { copy } from '../../copy/en';
import { pulseTo } from '../../nav';
import { finishOnboarding } from '../../state/store';

export default function Welcome() {
  const compact = useCompact();
  return (
    <Screen fit>
      <TopBar left={copy.brand} />
      <Stack gap={compact ? 16 : 26}>
        <Lamp size={compact ? 116 : 170} label={copy.brand} labelSize={compact ? 20 : 30} style={{ marginLeft: 6, marginTop: compact ? 18 : 0 }} />
        <H1>{copy.welcome.title}</H1>
        <Body>{copy.welcome.sub}</Body>
      </Stack>
      <Stack center>
        <Cta label={copy.welcome.cta} onPress={() => pulseTo(copy.pulse.start, '/swipes', 1)} />
        <Pill
          label={copy.welcome.skip}
          onPress={() => {
            finishOnboarding();
            router.replace('/scan');
          }}
        />
        <Fine>{copy.byline}</Fine>
      </Stack>
    </Screen>
  );
}
