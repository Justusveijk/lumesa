import { Lamp } from '../../components/Lamp';
import { Body, H1, Row, Screen } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';

export default function FriendsTab() {
  return (
    <Screen spread={false} edges={['top']} style={{ justifyContent: 'center', gap: 22, paddingBottom: BAR_SPACE }}>
      <Row gap={16}>
        <Lamp size={72} />
        <Lamp size={72} tone="off" mood="still" accessibilityLabel="An empty seat" />
        <Lamp size={72} tone="off" mood="still" accessibilityLabel="An empty seat" />
      </Row>
      <H1>{copy.friends.title}</H1>
      <Body>{copy.friends.sub}</Body>
    </Screen>
  );
}
