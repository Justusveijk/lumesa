import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Body, Chip, Cta, Fine, H1, Row, Screen, Stack, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import type { Rule } from '../../engine/types';
import { getState, setRules } from '../../state/store';

export default function Rules() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [picked, setPicked] = useState<Rule[]>(() => getState().profile.rules);
  const toggle = (r: Rule) => setPicked((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]));
  const next = () => {
    setRules(picked);
    if (edit) router.back();
    else router.replace('/anything-else');
  };
  return (
    <Screen fit>
      <TopBar left={copy.brand} right={edit ? copy.rules.editStep : copy.rules.step} />
      <Stack>
        <H1>{copy.rules.title}</H1>
        <Body>{copy.rules.sub}</Body>
      </Stack>
      <Row wrap>
        {copy.rules.options.map((r) => (
          <Chip key={r} label={r} on={picked.includes(r)} onPress={() => toggle(r)} />
        ))}
      </Row>
      <Stack>
        <Fine>{copy.rules.note}</Fine>
        <Cta label={edit ? copy.rules.save : copy.rules.next} onPress={next} />
      </Stack>
    </Screen>
  );
}
