import Link from 'next/link';
import { Wordmark } from '@/components/brand/Wordmark';
import { NFCCard } from '@/components/brand/NFCCard';
import { MaterialPicker } from '@/components/landing/MaterialPicker';
import { PricingLedger } from '@/components/landing/PricingLedger';
import { PilotForm } from '@/components/landing/PilotForm';

export default function LandingPage() {
  return (
    <div className="relative">
      <Nav />
      <main>
        <Hero />
        <HowItWorks />
        <Pricing />
        <Pilot />
      </main>
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <nav className="sticky top-0 z-40 border-b border-line bg-cream/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Wordmark size="sm" />
        <Link
          href="/login"
          className="font-body text-sm text-bone-soft transition-colors duration-250 hover:text-bone"
        >
          Log in
        </Link>
      </div>
    </nav>
  );
}

function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-6 pb-24 pt-20 md:pt-28">
      <div className="grid items-center gap-16 lg:grid-cols-2">
        <div className="max-w-xl">
          <p className="mb-6 font-mono text-xs uppercase tracking-eyebrow text-bone-mid">
            NFC &middot; No app &middot; Under thirty seconds
          </p>

          <h1 className="mb-6 font-display text-5xl font-normal leading-[1.05] tracking-display text-bone md:text-6xl">
            The right dish,{' '}
            <span className="font-light italic text-terracotta">chosen</span> in
            thirty seconds.
          </h1>

          <p className="mb-10 max-w-md font-body text-lg leading-relaxed text-bone-soft">
            A diner taps the tag on the table, answers three short questions, and
            receives three ranked dishes with drink pairings. No app. No account.
          </p>

          <Link
            href="#pilot"
            className="inline-block rounded-full bg-terracotta px-8 py-4 font-body font-medium text-cream transition-colors duration-250 hover:bg-terracotta-deep"
          >
            Join the Amsterdam pilot
          </Link>
        </div>

        <div className="flex flex-col items-center gap-10">
          <NFCCard />
          <MaterialPicker />
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      no: '01',
      title: 'Tap',
      body: 'The diner taps the tag on the table. Nothing to download, nothing to sign into.',
    },
    {
      no: '02',
      title: 'Answer',
      body: 'Three short steps on their phone. Mood, appetite and anything they avoid.',
    },
    {
      no: '03',
      title: 'Discover',
      body: 'Three ranked dishes with drink pairings, ready to order in under a minute.',
    },
  ];

  return (
    <section id="how-it-works" className="mx-auto max-w-6xl px-6 py-28">
      <p className="mb-4 font-mono text-xs uppercase tracking-eyebrow text-bone-mid">
        How it works
      </p>
      <h2 className="mb-20 max-w-xl font-display text-4xl font-normal tracking-display text-bone md:text-5xl">
        From table to{' '}
        <span className="font-light italic text-terracotta">plate</span>,
        understood.
      </h2>

      <div className="grid gap-14 md:grid-cols-3">
        {steps.map((step) => (
          <div key={step.no}>
            <p className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid">
              {step.no}
            </p>
            <h3 className="mt-5 font-display text-2xl tracking-display text-bone">
              {step.title}
            </h3>
            <p className="mt-3 font-body leading-relaxed text-bone-soft">
              {step.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-4xl px-6 py-28">
      <p className="mb-4 font-mono text-xs uppercase tracking-eyebrow text-bone-mid">
        Pricing
      </p>
      <h2 className="mb-16 max-w-xl font-display text-4xl font-normal tracking-display text-bone md:text-5xl">
        Priced to{' '}
        <span className="font-light italic text-terracotta">belong</span> on the
        table.
      </h2>

      <PricingLedger />

      <p className="mt-6 font-body text-sm text-bone-mid">
        Per venue, per month. No commission on covers. Cancel any time.
      </p>
    </section>
  );
}

function Pilot() {
  return (
    <section id="pilot" className="border-t border-line bg-cream-light py-28">
      <div className="mx-auto max-w-xl px-6 text-center">
        <p className="mb-4 font-mono text-xs uppercase tracking-eyebrow text-bone-mid">
          Amsterdam pilot
        </p>
        <h2 className="mb-4 font-display text-4xl font-normal tracking-display text-bone">
          Join the{' '}
          <span className="font-light italic text-terracotta">pilot</span>.
        </h2>
        <p className="mb-10 font-body text-bone-soft">
          We are onboarding a small group of restaurants this season. Leave your
          email and we will reach out.
        </p>

        <PilotForm />
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line py-14">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <Wordmark size="sm" />
          <p className="mt-3 max-w-xs font-body text-sm text-bone-soft">
            The menu, understood. Built for restaurants that care how a table
            feels.
          </p>
        </div>
        <p className="font-mono text-[0.7rem] uppercase tracking-eyebrow text-bone-mid">
          Numina Labs &middot; Amsterdam
        </p>
      </div>
    </footer>
  );
}
