import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { SwipeDeck, type Card } from '../../components/SwipeDeck';
import { Screen, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { CUISINES } from '../../engine/cuisines';
import { quickDeck } from '../../engine/taste';
import type { Feature } from '../../engine/types';
import { pulseTo } from '../../nav';
import { getState, markPalate, recordQuick, recordSwipe } from '../../state/store';

/**
 * Quick yes-or-no questions. Three uses of one screen:
 *   first time (onboarding) and `redo` from the taste page, each time about other flavours,
 *   and `cuisine` for a deeper test of one kitchen, which shows whole dishes.
 */
export default function Swipes() {
  const { redo, cuisine } = useLocalSearchParams<{ redo?: string; cuisine?: string }>();
  const kitchen = cuisine ? CUISINES[cuisine] : undefined;
  const again = !!redo || !!cuisine;
  // Drawn once per visit, so the cards don't change while someone is answering.
  const [cards] = useState<Card[]>(() =>
    kitchen
      ? kitchen.map((d) => ({ id: d.key, name: d.name, note: d.note, label: copy.swipes.dishLabel }))
      : quickDeck(getState().profile).map((f) => ({ id: f, name: copy.swipes.cards[f][0], note: copy.swipes.cards[f][1] })),
  );

  return (
    <Screen>
      <SwipeDeck
        cards={cards}
        title={cuisine ? copy.palate.title(cuisine) : copy.swipes.title}
        sub={cuisine ? copy.palate.sub : copy.swipes.sub}
        skipLabel={kitchen ? copy.swipes.skip : copy.swipes.either}
        header={(n, total) => <TopBar left={copy.brand} right={again ? `${n} / ${total}` : copy.swipes.step} />}
        onAnswer={(card, liked) => {
          if (!kitchen) return recordQuick(card.id as Feature, liked === null ? 0 : liked ? 1 : -1);
          const dish = kitchen.find((d) => d.key === card.id);
          if (dish && liked !== null) recordSwipe(dish.features, liked, dish.key);
        }}
        onDone={() => {
          if (cuisine) markPalate(cuisine);
          if (again) router.back();
          else pulseTo(copy.pulse.afterSwipes, '/anything-else', 2);
        }}
      />
    </Screen>
  );
}
