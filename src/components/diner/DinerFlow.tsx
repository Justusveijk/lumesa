'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { RecommendationCard } from '@/components/quiz/RecommendationCard';
import { FullMenu } from './FullMenu';
import {
  MOOD_FITS,
  DINER_DIETS,
  EU_ALLERGENS,
  ALLERGEN_LABELS,
  type Allergen,
  type MoodFit,
  type DietFlag,
  type DishCategory,
} from '@/lib/constants';
import type { Recommendation } from '@/types/db';
import type { RecommendRequest } from '@/lib/recommend-schema';

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  price: number | null;
  category: DishCategory;
}

type Stage = 'welcome' | 'q1' | 'q2' | 'q3' | 'loading' | 'results';

const PREFS_KEY = 'mesa_diner_prefs';

const MOOD_LABELS: Record<MoodFit, string> = {
  comforting: 'Comforting',
  fresh: 'Fresh',
  rich: 'Rich',
  adventurous: 'Adventurous',
  light: 'Light',
};
const HUNGER = [
  { key: 'light', label: 'Just a bite' },
  { key: 'regular', label: 'A proper meal' },
  { key: 'hungry', label: 'Really hungry' },
] as const;
const OCCASIONS = [
  { key: 'solo', label: 'On my own' },
  { key: 'date', label: 'A date' },
  { key: 'friends', label: 'With friends' },
  { key: 'family', label: 'Family' },
] as const;
const SPICE = [
  { key: 0, label: 'None' },
  { key: 1, label: 'Mild' },
  { key: 2, label: 'Medium' },
  { key: 3, label: 'Bring the heat' },
] as const;

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-4 py-2 font-body text-sm transition-colors ${
        active
          ? 'border-bone bg-bone text-cream-light'
          : 'border-line text-bone hover:border-bone-soft'
      }`}
    >
      {children}
    </button>
  );
}

function StepShell({
  eyebrow,
  title,
  children,
  onBack,
  onNext,
  nextLabel = 'Continue',
  nextDisabled,
}: {
  eyebrow: string;
  title: React.ReactNode;
  children: React.ReactNode;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
}) {
  return (
    <div className="mx-auto max-w-md">
      <p className="mb-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
        {eyebrow}
      </p>
      <h2 className="mb-6 font-display text-3xl tracking-display text-bone">{title}</h2>
      <div className="mb-8">{children}</div>
      <div className="flex items-center justify-between">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <Button onClick={onNext} disabled={nextDisabled}>
          {nextLabel}
        </Button>
      </div>
    </div>
  );
}

export function DinerFlow({
  restaurantId,
  restaurantName,
  menu,
}: {
  restaurantId: string;
  restaurantName: string;
  menu: MenuItem[];
}) {
  const [stage, setStage] = useState<Stage>('welcome');
  const [showMenu, setShowMenu] = useState(false);
  const [hasPrefs, setHasPrefs] = useState(false);

  const [mood, setMood] = useState<MoodFit | null>(null);
  const [hunger, setHunger] = useState<(typeof HUNGER)[number]['key'] | null>(null);
  const [occasion, setOccasion] = useState<string | null>(null);
  const [spice, setSpice] = useState<0 | 1 | 2 | 3 | null>(null);
  const [diets, setDiets] = useState<DietFlag[]>([]);
  const [avoid, setAvoid] = useState<Allergen[]>([]);
  const [moreAllergens, setMoreAllergens] = useState(false);

  const [results, setResults] = useState<{
    recommendations: Recommendation[];
    safeCount: number;
    totalActive: number;
    explanations: Record<string, string>;
  } | null>(null);
  // A technical failure must NEVER look like a safety result ("nothing safe").
  // We track it separately and show a clear error asking the guest to try again.
  const [errored, setErrored] = useState(false);

  // Welcome-back: recall saved diets/allergens (spec §10 — never ask twice).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw) as { diets?: DietFlag[]; avoid_allergens?: Allergen[] };
        if (p.diets?.length || p.avoid_allergens?.length) {
          // Hydrating from localStorage must happen after mount (no localStorage
          // during SSR), so these state writes are a legitimate external sync.
          /* eslint-disable react-hooks/set-state-in-effect */
          setDiets(p.diets ?? []);
          setAvoid(p.avoid_allergens ?? []);
          setHasPrefs(true);
          /* eslint-enable react-hooks/set-state-in-effect */
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  const avoidSummary = avoid.length
    ? avoid.map((a) => ALLERGEN_LABELS[a].toLowerCase()).join(', ')
    : diets.length
      ? DINER_DIETS.filter((d) => diets.includes(d.key)).map((d) => d.label.toLowerCase()).join(', ')
      : '';

  async function submit() {
    setStage('loading');
    setErrored(false);
    // Typed against the route's own schema (shared source of truth) so any
    // client/route drift is a compile error, not a silent 400 at runtime.
    const payload: RecommendRequest = {
      restaurantId,
      answers: {
        mood: mood ?? undefined,
        hunger: hunger ?? undefined,
        occasion: occasion ?? undefined,
        spice: spice ?? undefined,
        diets,
        avoid_allergens: avoid,
      },
    };
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ diets, avoid_allergens: avoid })
      );
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      // A non-2xx response is a technical failure, not an empty-safe result.
      if (!res.ok) {
        setErrored(true);
        setStage('results');
        return;
      }
      const data = await res.json();
      setResults({
        recommendations: data.recommendations ?? [],
        safeCount: data.safeCount ?? 0,
        totalActive: data.totalActive ?? 0,
        explanations: data.explanations ?? {},
      });
      setStage('results');
    } catch {
      // Network drop / parse failure — again, an error, not "nothing safe".
      setErrored(true);
      setStage('results');
    }
  }

  function restart() {
    setMood(null);
    setHunger(null);
    setOccasion(null);
    setSpice(null);
    setResults(null);
    setErrored(false);
    setStage('welcome');
  }

  const toggle = <T,>(arr: T[], v: T, set: (x: T[]) => void) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const allergenList = moreAllergens ? EU_ALLERGENS : EU_ALLERGENS.slice(0, 6);

  return (
    <div className="min-h-dvh px-6 py-10">
      {/* Full-menu escape hatch, on every screen */}
      <button
        type="button"
        onClick={() => setShowMenu(true)}
        className="fixed right-5 top-5 z-30 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid hover:text-bone"
      >
        Full menu
      </button>
      {showMenu && <FullMenu menu={menu} onClose={() => setShowMenu(false)} />}

      <AnimatePresence mode="wait">
        <motion.div
          key={stage}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          className="pt-10"
        >
          {stage === 'welcome' && (
            <div className="mx-auto max-w-md text-center">
              <p className="mb-3 font-mono text-xs uppercase tracking-eyebrow text-bone-mid">
                Welcome to
              </p>
              <h1 className="mb-4 font-display text-5xl leading-tight tracking-display text-bone">
                {restaurantName}
              </h1>
              {hasPrefs ? (
                <>
                  <p className="mb-8 font-body text-lg text-bone-soft">
                    Welcome back.{' '}
                    {avoidSummary ? (
                      <>Still avoiding {avoidSummary}?</>
                    ) : (
                      <>Ready to find your dish?</>
                    )}
                  </p>
                  <div className="flex flex-col gap-3">
                    <Button size="lg" onClick={() => setStage('q1')}>
                      Yes, find my dish
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setHasPrefs(false);
                        setStage('q3');
                      }}
                      className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
                    >
                      Edit what I avoid
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mb-8 font-body text-lg text-bone-soft">
                    Three questions. We will find what suits you.
                  </p>
                  <Button size="lg" onClick={() => setStage('q1')}>
                    Find your dish
                  </Button>
                </>
              )}
            </div>
          )}

          {stage === 'q1' && (
            <StepShell
              eyebrow="01 — Mood"
              title={
                <>
                  What are you <span className="italic text-terracotta">after</span>?
                </>
              }
              onNext={() => setStage('q2')}
              nextDisabled={!mood}
            >
              <div className="flex flex-wrap gap-2">
                {MOOD_FITS.map((m) => (
                  <Pill key={m} active={mood === m} onClick={() => setMood(m)}>
                    {MOOD_LABELS[m]}
                  </Pill>
                ))}
              </div>
            </StepShell>
          )}

          {stage === 'q2' && (
            <StepShell
              eyebrow="02 — The meal"
              title="Tell us a little more."
              onBack={() => setStage('q1')}
              onNext={() => setStage('q3')}
            >
              <div className="space-y-6">
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
                    How hungry
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {HUNGER.map((h) => (
                      <Pill key={h.key} active={hunger === h.key} onClick={() => setHunger(h.key)}>
                        {h.label}
                      </Pill>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
                    The occasion
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {OCCASIONS.map((o) => (
                      <Pill
                        key={o.key}
                        active={occasion === o.key}
                        onClick={() => setOccasion(occasion === o.key ? null : o.key)}
                      >
                        {o.label}
                      </Pill>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
                    Spice
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SPICE.map((s) => (
                      <Pill key={s.key} active={spice === s.key} onClick={() => setSpice(s.key)}>
                        {s.label}
                      </Pill>
                    ))}
                  </div>
                </div>
              </div>
            </StepShell>
          )}

          {stage === 'q3' && (
            <StepShell
              eyebrow="03 — What to avoid"
              title="Anything we should know?"
              onBack={() => (hasPrefs ? setStage('welcome') : setStage('q2'))}
              onNext={submit}
              nextLabel="Find my dish"
            >
              <div className="space-y-6">
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
                    Diet
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {DINER_DIETS.map((d) => (
                      <Pill
                        key={d.key}
                        active={diets.includes(d.key)}
                        onClick={() => toggle(diets, d.key, setDiets)}
                      >
                        {d.label}
                      </Pill>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
                    Allergens to avoid
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {allergenList.map((a) => (
                      <Pill
                        key={a}
                        active={avoid.includes(a)}
                        onClick={() => toggle(avoid, a, setAvoid)}
                      >
                        {ALLERGEN_LABELS[a]}
                      </Pill>
                    ))}
                    {!moreAllergens && (
                      <button
                        type="button"
                        onClick={() => setMoreAllergens(true)}
                        className="rounded-full border border-dashed border-line px-4 py-2 font-body text-sm text-bone-mid hover:border-bone-soft hover:text-bone"
                      >
                        More…
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </StepShell>
          )}

          {stage === 'loading' && (
            <div className="mx-auto max-w-md py-20 text-center">
              <span className="relative mx-auto mb-6 flex h-3 w-3">
                <span className="absolute h-3 w-3 animate-ping rounded-full bg-terracotta/60" />
                <span className="h-3 w-3 rounded-full bg-terracotta" />
              </span>
              <p className="font-display text-2xl tracking-display text-bone">
                Finding your <span className="italic text-terracotta">table</span>…
              </p>
            </div>
          )}

          {stage === 'results' && errored && (
            <div className="mx-auto max-w-md py-10 text-center">
              <h2 className="font-display text-3xl tracking-display text-bone">
                Something went <span className="italic text-terracotta">wrong</span>.
              </h2>
              <p className="mx-auto mt-3 max-w-sm font-body text-bone-soft">
                We could not load your recommendations just now. This is a technical
                hiccup, not a result. Please try again, or ask your waiter.
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <Button size="lg" onClick={() => void submit()}>
                  Try again
                </Button>
                <button
                  type="button"
                  onClick={() => setShowMenu(true)}
                  className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
                >
                  See the full menu
                </button>
              </div>
            </div>
          )}

          {stage === 'results' && !errored && results && (
            <div className="mx-auto max-w-md">
              {results.recommendations.length === 0 ? (
                <div className="py-10 text-center">
                  <h2 className="font-display text-3xl tracking-display text-bone">
                    Nothing safe to suggest.
                  </h2>
                  <p className="mx-auto mt-3 max-w-sm font-body text-bone-soft">
                    With what you asked us to avoid, we could not find a dish we can
                    stand behind. Please browse the full menu or ask your waiter.
                  </p>
                  <div className="mt-8 flex flex-col gap-3">
                    <Button size="lg" onClick={() => setShowMenu(true)}>
                      See the full menu
                    </Button>
                    <button
                      type="button"
                      onClick={restart}
                      className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
                    >
                      Start again
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {results.recommendations.length < 3 ? (
                    <h2 className="mb-6 font-display text-2xl leading-snug tracking-display text-bone">
                      {results.recommendations.length}{' '}
                      {results.recommendations.length === 1 ? 'dish is' : 'dishes are'} safe
                      for you tonight. Here{' '}
                      {results.recommendations.length === 1 ? 'it is' : 'they are'}.
                    </h2>
                  ) : (
                    <p className="mb-6 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
                      Three for you
                    </p>
                  )}
                  <div className="space-y-4">
                    {results.recommendations.map((rec, i) => (
                      <RecommendationCard
                        key={rec.dish.id}
                        recommendation={rec}
                        index={i}
                        explanations={results.explanations}
                      />
                    ))}
                  </div>
                  <div className="mt-8 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={restart}
                      className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
                    >
                      Start again
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMenu(true)}
                      className="font-mono text-xs uppercase tracking-eyebrow text-bone-mid hover:text-bone"
                    >
                      Full menu
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
