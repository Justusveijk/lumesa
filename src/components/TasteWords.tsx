import * as Haptics from 'expo-haptics';
import { copy } from '../copy/en';
import { WORD_GROUPS, wordRuledOut } from '../engine/taste';
import type { Feature } from '../engine/types';
import { setWant, useStore } from '../state/store';
import { Caps, Chip, Row, Stack } from './ui';

/**
 * The words Lumesa describes dishes in, for the person to steer with. One tap is "more of this", a second
 * "less of this", a third takes it back. Words their food rules already leave out aren't offered.
 */
export function TasteWords() {
  const wants = useStore((s) => s.profile.wants) ?? {};
  const rules = useStore((s) => s.profile.rules);
  const c = copy.tune;
  const tap = (f: Feature) => {
    Haptics.selectionAsync().catch(() => {});
    setWant(f, wants[f] === 1 ? -1 : wants[f] === -1 ? null : 1);
  };
  return (
    <Stack gap={16}>
      {WORD_GROUPS.map(({ id, words }) => (
        <Stack key={id} gap={8}>
          <Caps>{c.groups[id]}</Caps>
          <Row wrap gap={8}>
            {words
              .filter((f) => !wordRuledOut(f, rules))
              .map((f) => {
                const word = copy.taste.words[f];
                const say = wants[f];
                return (
                  <Chip
                    key={f}
                    small
                    on={say === 1}
                    less={say === -1}
                    label={say === 1 ? `+ ${word}` : say === -1 ? `− ${word}` : word}
                    accessibilityLabel={say === 1 ? c.moreOf(word) : say === -1 ? c.lessOf(word) : word}
                    accessibilityHint={c.hint}
                    onPress={() => tap(f)}
                  />
                );
              })}
          </Row>
        </Stack>
      ))}
    </Stack>
  );
}
