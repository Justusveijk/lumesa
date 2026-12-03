import { Lamp } from '../../components/Lamp';
import { Body, Cta, Fine, H1, Screen, Stack, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { pulseTo } from '../../nav';

export default function Welcome() {
  return (
    <Screen>
      <TopBar left={copy.brand} />
      <Stack gap={26}>
        <Lamp size={170} label={copy.brand} labelSize={40} style={{ marginLeft: 6 }} />
        <H1>{copy.welcome.title}</H1>
        <Body>{copy.welcome.sub}</Body>
      </Stack>
      <Stack center>
        <Cta label={copy.welcome.cta} onPress={() => pulseTo(copy.pulse.start, '/swipes', 1)} />
        <Fine>{copy.byline}</Fine>
      </Stack>
    </Screen>
  );
}
