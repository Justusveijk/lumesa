import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { SwipeDeck } from '../../components/SwipeDeck';
import { Screen, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { CUISINES } from '../../engine/cuisines';
import { SWIPE_DISHES } from '../../engine/seed';
import { pulseTo } from '../../nav';
import type { Feature } from '../../engine/types';
import { markPalate, recordSwipe, redoTaste } from '../../state/store';

/**
 * The taste swipes. Three uses of one screen:
 *   first time (onboarding), `redo` from the You page, and `cuisine` for a deeper test of one kitchen.
 */
export default function Swipes() {
  const { redo, cuisine } = useLocalSearchParams<{ redo?: string; cuisine?: string }>();
  const deck = (cuisine && CUISINES[cuisine]) || SWIPE_DISHES;
  const again = !!redo || !!cuisine;
  // A redo only counts once it's finished: until then the old taste stays as it was.
  const redone = useRef<{ features: Feature[]; liked: boolean; key: string }[]>([]);
  const byKey = new Map(deck.map((d) => [d.key, d]));

  return (
    <Screen>
      <SwipeDeck
        cards={deck.map((d) => ({ id: d.key, name: d.name, note: d.note }))}
        title={cuisine ? copy.palate.title(cuisine) : copy.swipes.title}
        sub={cuisine ? copy.palate.sub : copy.swipes.sub}
        header={(n, total) => <TopBar left={copy.brand} right={again ? `${n} / ${total}` : copy.swipes.step} />}
        onAnswer={(card, liked) => {
          const dish = byKey.get(card.id);
          if (!dish || liked === null) return;
          if (redo) redone.current.push({ features: dish.features, liked, key: dish.key });
          else recordSwipe(dish.features, liked, dish.key);
        }}
        onDone={() => {
          if (cuisine) markPalate(cuisine);
          if (redo && redone.current.length > 0) redoTaste(redone.current);
          if (again) router.back();
          else pulseTo(copy.pulse.afterSwipes, '/tune', 2);
        }}
      />
    </Screen>
  );
}
