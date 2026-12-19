import { OnlyWhen } from '../components/Feature';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { Lamp } from '../components/Lamp';
import { Body, Cta, Fine, H1, Option, Pill, Row, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { config } from '../services/config';
import { PurchaseCancelled, purchases, type Product, type ProductId } from '../services/purchases';
import { applyGrant, paywallOn, picksAvailable, useStore } from '../state/store';

/** The lamp has gone dark. Choosing a plan relights it. */
export default function PaywallGate() {
  const on = useStore((s) => paywallOn(s) || s.plan.sub);
  return (
    <OnlyWhen on={on}>
      <Paywall />
    </OnlyWhen>
  );
}

function Paywall() {
  const account = useStore((s) => s.account);
  const plan = useStore((s) => s.plan);
  const [products, setProducts] = useState<Product[]>([]);
  const [choice, setChoice] = useState<ProductId | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const c = copy.paywall;

  useEffect(() => {
    purchases.products().then(setProducts).catch(() => {});
  }, []);

  const price = (id: ProductId) => products.find((p) => p.id === id)?.price ?? config.prices[id];
  const perMonth = products.find((p) => p.id === 'year')?.perMonth ?? config.prices.yearPerMonth;

  const buy = async () => {
    if (!choice || busy) return;
    if (!account) return router.push({ pathname: '/remember', params: { from: 'paywall' } });
    setBusy(true);
    setMessage('');
    try {
      applyGrant(await purchases.purchase(choice));
      router.back();
    } catch (e) {
      if (!(e instanceof PurchaseCancelled)) setMessage(purchases.available ? c.failed : c.unavailable);
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const grant = await purchases.restore();
      if (grant) {
        applyGrant(grant);
        setMessage(c.restored);
      } else setMessage(c.nothingToRestore);
    } catch {
      setMessage(c.unavailable);
    } finally {
      setBusy(false);
    }
  };

  const open = (url: string) => (url ? Linking.openURL(url).catch(() => {}) : setMessage(copy.settings.linkSoon));
  const left = picksAvailable(plan);
  const out = !plan.sub && left === 0;
  const trial = c.trial(config.trialDays);

  return (
    <Screen scroll>
      <TopBar left={copy.brand} right={<Pill label={c.close} onPress={() => router.back()} />} />
      <Stack gap={14}>
        {choice ? (
          <Lamp key={choice} size={110} mood="pop" label={choice === 'pack' ? String(config.packPicks) : '∞'} labelSize={44} sublabel={choice === 'pack' ? c.lampPack : c.lampSub} />
        ) : (
          <Lamp size={110} tone="off" mood="still" label={String(plan.sub ? '∞' : left)} labelSize={40} sublabel={c.left} />
        )}
        <H1>{out ? c.title : copy.settings.plan}</H1>
        <Body>{out ? c.sub : c.subHasPicks}</Body>
      </Stack>
      <Stack gap={10}>
        <Option label={c.year} note={`${c.yearPerMonth(perMonth)} · ${trial}`} price={price('year')} on={choice === 'year'} onPress={() => setChoice('year')} />
        <Option label={c.month} note={trial} price={price('month')} on={choice === 'month'} onPress={() => setChoice('month')} />
        <Option label={c.pack} price={price('pack')} on={choice === 'pack'} onPress={() => setChoice('pack')} />
      </Stack>
      <Stack center>
        <Cta label={!choice ? c.choose : account ? c.cta : c.guestCta} disabled={!choice || busy} onPress={buy} />
        {message ? <Fine center>{message}</Fine> : null}
        <Row wrap style={{ justifyContent: 'center' }}>
          <Pill label={c.student(config.prices.student, config.prices.studentPerMonth)} onPress={() => setMessage(c.studentSoon)} />
          <Pill label={c.restore} onPress={restore} />
        </Row>
        <Row>
          <Pill label={c.terms} onPress={() => open(config.termsUrl)} />
          <Pill label={c.privacy} onPress={() => open(config.privacyUrl)} />
        </Row>
        <Fine center>{c.legal(config.trialDays)}</Fine>
      </Stack>
    </Screen>
  );
}
