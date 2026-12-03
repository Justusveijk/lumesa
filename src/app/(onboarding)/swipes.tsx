import { router, useLocalSearchParams } from 'expo-router';
import { SwipeDeck } from '../../components/SwipeDeck';
import { Screen, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { CUISINES } from '../../engine/cuisines';
import { SWIPE_DISHES } from '../../engine/seed';
import { pulseTo } from '../../nav';
import { markPalate, recordSwipe } from '../../state/store';

/**
 * The taste swipes. Three uses of one screen:
 *   first time (onboarding), `redo` from the You page, and `cuisine` for a deeper test of one kitchen.
 */
export default function Swipes() {
  const { redo, cuisine } = useLocalSearchParams<{ redo?: string; cuisine?: string }>();
  const deck = (cuisine && CUISINES[cuisine]) || SWIPE_DISHES;
  const again = !!redo || !!cuisine;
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
          if (dish && liked !== null) recordSwipe(dish.features, liked, dish.key);
        }}
        onDone={() => {
          if (cuisine) markPalate(cuisine);
          if (again) router.back();
          else pulseTo(copy.pulse.afterSwipes, '/rules', 2);
        }}
      />
    </Screen>
  );
}
