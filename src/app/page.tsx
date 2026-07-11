import Link from 'next/link';
import '@/styles/landing.css';
import { HeroTagScene } from '@/components/landing/HeroTagScene';
import { PricingTiers } from '@/components/landing/PricingTiers';
import { PilotForm } from '@/components/landing/PilotForm';
import { MaterialSwatch } from '@/components/brand/MaterialSwatch';

// 1:1 conversion of mesa-landing-v6.html (the design source of truth). Styles
// live in src/styles/landing.css; interactive bits are the client components.
export default function LandingPage() {
  return (
    <div className="lp">
      <nav className="lp-nav">
        <div className="wrap nav-inner">
          <a className="wordmark" href="#top" aria-label="MESA home">
            MESA<span className="dot" aria-hidden="true" />
          </a>
          <div className="nav-links">
            <a href="#how">How it works</a>
            <a href="#tag">The tag</a>
            <a href="#restaurants">For restaurants</a>
            <a href="#pricing">Pricing</a>
            <Link href="/login">Log in</Link>
            <a className="btn btn-primary" href="#pilot">
              Become a pilot
            </a>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="hero" id="top">
        <div className="wrap hero-grid">
          <div>
            <span className="eyebrow">On the table, not in the way</span>
            <h1>
              The menu, <span className="accent-i">narrowed</span>.
            </h1>
            <p className="lede">
              Guests tap the tag on the table. Thirty seconds later they’re choosing
              between three dishes worth ordering. MESA narrows. They choose.
            </p>
            <div className="hero-ctas">
              <a className="btn btn-primary" href="#pilot">
                Become a pilot restaurant
              </a>
              <a className="btn btn-ghost" href="#how">
                See how it works
              </a>
            </div>
            <p className="hero-note">
              No app. No account. Nothing to install. <strong>A tag, not a terminal.</strong>
            </p>
          </div>
          <HeroTagScene />
        </div>
      </header>

      {/* STATS */}
      <div className="stats">
        <div className="wrap stats-grid">
          <div className="stat">
            <div className="num">
              500<em>k</em>
            </div>
            <p className="cap">
              Dutch diners with a food allergy. They pick the restaurant for the whole
              table.
            </p>
          </div>
          <div className="stat">
            <div className="num">
              {'>'}
              <em>half</em>
            </div>
            <p className="cap">of venues fail NVWA allergen information checks.</p>
          </div>
          <div className="stat">
            <div className="num">
              30<em>s</em>
            </div>
            <p className="cap">from tap to three ranked dishes.</p>
          </div>
        </div>
      </div>

      {/* VETO */}
      <section>
        <div className="wrap veto">
          <div>
            <span className="eyebrow">The veto vote</span>
            <p className="veto-quote" style={{ marginTop: 16 }}>
              One guest decides where <em>six people</em> eat tonight.
            </p>
          </div>
          <div className="veto-body">
            <p>
              The guest with an allergy chooses the restaurant. Everyone follows.{' '}
              <strong>MESA makes them choose yours</strong>, with chef-confirmed allergen
              answers on every dish, handled quietly on their own phone.
            </p>
            <p>
              And for everyone else it solves the universal one: the menu is a wall. MESA
              finds the dish they’d have missed.
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">For diners</span>
            <h2>
              Tap. Answer. <span className="accent-i">Choose</span>.
            </h2>
          </div>
          <div className="how-grid">
            <ul className="steps-v">
              <li>
                <span className="k">01</span>
                <div>
                  <h3>Mood</h3>
                  <p>Comforting, fresh, rich or adventurous. One tap.</p>
                </div>
              </li>
              <li>
                <span className="k">02</span>
                <div>
                  <h3>The meal</h3>
                  <p>Quick bite or long evening. Sharing or not. How much heat.</p>
                </div>
              </li>
              <li>
                <span className="k">03</span>
                <div>
                  <h3>What they avoid</h3>
                  <p>Diets and all 14 EU allergens. Asked last, remembered for next time.</p>
                </div>
              </li>
            </ul>
            <div className="phone-wrap">
              <div className="phone" aria-label="Example of MESA recommendations on a phone">
                <div className="phone-head">
                  <span>Your matches</span>
                  <b>De Zilveren Vork</b>
                </div>
                <div className="rec">
                  <span className="rk">Nº1 — Best match</span>
                  <h4>Slow-braised short rib</h4>
                  <p className="why">
                    Rich and comforting, exactly the evening you’re after. No nuts, chef
                    confirmed.
                  </p>
                  <p className="pair">
                    <span className="dot" />
                    Pairs with the Rioja Crianza
                  </p>
                </div>
                <div className="rec dim">
                  <span className="rk">Nº2 — Close second</span>
                  <h4>Wild mushroom risotto</h4>
                  <p className="pair">
                    <span className="dot" />
                    Pairs with the white Côtes du Rhône
                  </p>
                </div>
                <div className="rec dim">
                  <span className="rk">Nº3 — The wildcard</span>
                  <h4>Charred hispi, miso butter</h4>
                  <p className="pair">
                    <span className="dot" />
                    Pairs with the dry cider
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* THE TAG */}
      <section className="tag-section" id="tag">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">The hardware, all of it</span>
            <h2>
              A small tag. <span className="accent-i">Nothing</span> else.
            </h2>
            <p>
              No tablet on the counter, no terminal integration, no staff training. The
              waiter mentions it once. The tag does the rest.
            </p>
          </div>
          <div className="materials">
            <div className="material-card">
              <MaterialSwatch material="steel" className="mb-4" />
              <h3>Brushed steel</h3>
              <p>Cool and precise, for marble and linen.</p>
            </div>
            <div className="material-card">
              <MaterialSwatch material="wood" className="mb-4" />
              <h3>Dark wood</h3>
              <p>Warm and quiet, for oak and candlelight.</p>
            </div>
            <div className="material-card">
              <MaterialSwatch material="recycled" className="mb-4" />
              <h3>Recycled neutral</h3>
              <p>Understated and durable, responsibly made.</p>
            </div>
          </div>
          {/* PHOTO SLOTS: replace inner content with <img src="..."> of real tag
              photography when shot. Until then each slot renders a styled in-situ
              suggestion so the section never looks unfinished. */}
          <div className="photo-row" aria-hidden="true">
            <div className="photo-slot">
              <MaterialSwatch material="steel" size={72} />
            </div>
            <div className="photo-slot">
              <MaterialSwatch material="wood" size={72} />
            </div>
            <div className="photo-slot">
              <MaterialSwatch material="recycled" size={72} />
            </div>
          </div>
          <div className="nothing-list">
            <div className="nothing">
              <strong>No QR stickers</strong>The tag reads as an object, not an advert.
            </div>
            <div className="nothing">
              <strong>No POS integration</strong>Ordering stays exactly as your service
              runs.
            </div>
            <div className="nothing">
              <strong>Responsibly sourced</strong>Materials chosen against B{' '}Corp
              standards.
            </div>
          </div>
        </div>
      </section>

      {/* MESAI */}
      <section className="mesai" id="restaurants">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">For restaurants — MESAi</span>
            <h2 style={{ color: 'var(--cream-light)' }}>
              See what your menu{' '}
              <span className="accent-i" style={{ color: 'var(--terracotta-soft)' }}>
                couldn’t tell you
              </span>
              .
            </h2>
          </div>
          <div className="mesai-grid">
            <ul className="mesai-points">
              <li>
                <h3>Menu read by AI, confirmed by your chef.</h3>
                <p>Photograph the menu, sign off each allergen, dish by dish.</p>
              </li>
              <li>
                <h3>An allergen record the NVWA can read.</h3>
                <p>Every confirmation timestamped and attributable.</p>
              </li>
              <li>
                <h3>Edit in minutes, not print runs.</h3>
                <p>Eighty-six the sea bass at 21:40, MESA stops recommending it at 21:40.</p>
              </li>
              <li>
                <h3>Reports you can act on.</h3>
                <p>Top dishes, pairing uptake, dietary demand at your tables.</p>
              </li>
            </ul>
            <div className="dash-wrap">
              <div className="dash-card" aria-label="Example MESAi dashboard card">
                <span className="dk">Today — De Zilveren Vork</span>
                <div className="big">47</div>
                <p className="sub">recommendations served</p>
                <div className="dash-rows">
                  <div className="dash-row">
                    <span>Most recommended</span>
                    <b>Short rib</b>
                  </div>
                  <div className="dash-row">
                    <span>Pairing uptake</span>
                    <b>38%</b>
                  </div>
                  <div className="dash-row">
                    <span>Asked for, not served</span>
                    <b>Veg starter</b>
                  </div>
                </div>
              </div>
              <div className="dash-chip">
                <span className="tick" />
                <span>41 of 41 dishes chef-confirmed</span>
              </div>
            </div>
          </div>
          <p className="data-line">
            Your POS tells you what sold. <em>MESA tells you what was wanted.</em>
          </p>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">Pricing</span>
            <h2>
              One subscription. <span className="accent-i">Everything</span> on the table.
            </h2>
            <p>Tags included. No setup fee, no per-guest pricing.</p>
          </div>
          <PricingTiers />
          <p className="pricing-note">
            MESA earns its line by lifting drink pairings and keeping constrained guests,
            the ones who choose for the whole table, choosing you.
          </p>
        </div>
      </section>

      {/* PILOT */}
      <section className="pilot" id="pilot">
        <div className="wrap pilot-grid">
          <div>
            <span className="eyebrow">The pilot programme</span>
            <h2 style={{ marginTop: 16 }}>
              Six months. <span className="accent-i">Free</span>.
            </h2>
            <p style={{ marginTop: 18, color: 'var(--ink-soft)' }}>
              A small group of pilot restaurants in Amsterdam and Utrecht. Full MESA, no
              invoice, first say in what we build next.
            </p>
            <PilotForm />
          </div>
          <div>
            <ul className="pilot-terms">
              <li>
                <strong>Six months free</strong>, tags included.
              </li>
              <li>
                <strong>In return:</strong> a case study and two introductions.
              </li>
              <li>
                <strong>Month seven:</strong> converts to a paid plan unless cancelled in
                writing. It’s in the agreement, no surprises.
              </li>
              <li>
                <strong>The tags stay</strong> when you convert.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="wrap foot">
          <a className="wordmark" href="#top" style={{ fontSize: 18 }}>
            MESA<span className="dot" aria-hidden="true" />
          </a>
          <span>
            Built in Amsterdam by{' '}
            <a href="https://numinalabs.app">Numina Labs</a>
          </span>
          <span>
            <a href="mailto:justus@numinalabs.app">justus@numinalabs.app</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
