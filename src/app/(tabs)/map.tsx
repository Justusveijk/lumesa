import { Lamp } from '../../components/Lamp';
import { Body, H1, Screen } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';

export default function MapTab() {
  return (
    <Screen spread={false} edges={['top']} style={{ justifyContent: 'center', gap: 22, paddingBottom: BAR_SPACE }}>
      <Lamp size={110} tone="off" mood="still" accessibilityLabel="An unlit lamp" />
      <H1>{copy.map.title}</H1>
      <Body>{copy.map.sub}</Body>
    </Screen>
  );
}
