import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Lamp } from '../components/Lamp';
import { Body, Cta, Fine, H1, Pill, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import type { Menu } from '../engine/types';
import { pending } from '../nav';
import { MenuError, menuService } from '../services/menu';
import { currentSpot } from '../services/location';
import { getState, setSpot, startVisit } from '../state/store';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The lamp flickers while it thinks, then flares when it has found the dish. */
export default function Reading() {
  const { mode, menuId } = useLocalSearchParams<{ mode: 'scan' | 'known'; menuId?: string }>();
  const [line, setLine] = useState(0);
  const [found, setFound] = useState(false);
  const [first, setFirst] = useState(false);
  const [place, setPlace] = useState('');
  const [failed, setFailed] = useState<null | 'unreadable' | 'not-a-menu' | 'offline'>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setFailed(null);
    setFound(false);
    setLine(0);
    const tick = setInterval(() => setLine((l) => Math.min(l + 1, copy.reading.lines.length - 2)), 900);

    (async () => {
      try {
        let menu: Menu | undefined;
        if (mode === 'known') {
          menu = menuId ? getState().menus[menuId] : undefined;
          await wait(1300);
        } else {
          const images = pending.images;
          if (images.length === 0) throw new MenuError('unreadable');
          // Never shorter than a beat, so the lamp gets to think.
          [menu] = await Promise.all([menuService.read(images), wait(1800)]);
        }
        if (!alive) return;
        if (!menu) throw new MenuError('unreadable');
        pending.images = [];
        clearInterval(tick);
        setPlace(menu.place);
        setFirst(menu.firstScan === true && !getState().menus[menu.id]);
        setLine(copy.reading.lines.length - 1);
        setFound(true);
        await wait(900);
        if (!alive) return;
        // Pin the place for the map, if they said yes to that. Never holds up the reveal.
        const scanned = menu;
        if (mode !== 'known' && getState().pinPlaces && !getState().spots[scanned.id]) currentSpot().then((spot) => spot && setSpot(scanned.id, spot));
        router.replace(startVisit(menu) ? '/reveal' : '/paywall');
      } catch (e) {
        if (!alive) return;
        clearInterval(tick);
        setFailed(e instanceof MenuError ? e.kind : 'unreadable');
      }
    })();

    return () => {
      alive = false;
      clearInterval(tick);
    };
  }, [mode, menuId, attempt]);

  if (failed) {
    return (
      <Screen>
        <TopBar left={copy.brand} right={<Pill label={copy.common.close} onPress={() => router.back()} />} />
        <Stack gap={22}>
          <Lamp size={120} mood="sad" />
          <H1>{failed === 'not-a-menu' ? copy.reading.emptyTitle : copy.reading.failTitle}</H1>
          <Body>{copy.reading.failSub}</Body>
        </Stack>
        <Cta label={copy.reading.retry} onPress={() => (pending.images.length > 0 && failed !== 'not-a-menu' ? setAttempt((a) => a + 1) : router.back())} />
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar left={copy.brand} right={place} />
      <Stack gap={28}>
        <Lamp size={150} mood={found ? 'flare' : 'think'} accessibilityLabel={copy.reading.titleScan} style={{ marginLeft: 10 }} />
        <H1>{mode === 'known' ? copy.reading.titleKnown : copy.reading.titleScan}</H1>
        <Body style={{ fontSize: 18 }} accessibilityLiveRegion="polite">
          {copy.reading.lines[line]}
        </Body>
      </Stack>
      {first ? <Fine>{copy.reading.first}</Fine> : <Fine> </Fine>}
    </Screen>
  );
}
