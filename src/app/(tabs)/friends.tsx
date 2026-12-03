import { Feature } from '../../components/Feature';
import { Screen } from '../../components/ui';
import { BAR_SPACE } from '../../nav';

export default function FriendsTab() {
  return (
    <Screen scroll edges={['top']} style={{ justifyContent: 'center', paddingBottom: BAR_SPACE + 24 }}>
      <Feature name="friends" />
    </Screen>
  );
}
