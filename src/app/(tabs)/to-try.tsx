import { Body, Caps, H1, Screen } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';

export default function ToTryTab() {
  return (
    <Screen spread={false} edges={['top']} style={{ justifyContent: 'center', gap: 22, paddingBottom: BAR_SPACE }}>
      <Caps>{copy.toTry.label}</Caps>
      <H1>{copy.toTry.title}</H1>
      <Body>{copy.toTry.sub}</Body>
    </Screen>
  );
}
