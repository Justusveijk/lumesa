'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Wordmark } from '@/components/brand/Wordmark';
import { NFCCard } from '@/components/brand/NFCCard';
import { Button } from '@/components/ui/Button';
import { ArrowRight, Utensils, BarChart3, CreditCard } from 'lucide-react';
import { toast } from 'sonner';

const fadeUp = {
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0 },
};

const stagger = {
  animate: { transition: { staggerChildren: 0.15 } },
};

export default function LandingPage() {
  return (
    <div className="relative">
      <Nav />
      <Hero />
      <HowItWorks />
      <ForRestaurants />
      <Pricing />
      <PilotCTA />
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <nav className="fixed top-0 inset-x-0 z-40 bg-cream/80 backdrop-blur-md border-b border-line">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Wordmark size="sm" />
        <div className="flex items-center gap-6">
          <a href="#how-it-works" className="font-body text-sm text-bone-soft hover:text-bone transition-colors duration-250 hidden md:block">
            How it works
          </a>
          <a href="#restaurants" className="font-body text-sm text-bone-soft hover:text-bone transition-colors duration-250 hidden md:block">
            For restaurants
          </a>
          <a href="#pilot" className="font-body text-sm text-bone-soft hover:text-bone transition-colors duration-250">
            Join the pilot
          </a>
        </div>
      </div>
    </nav>
  );
}

function Hero() {
  return (
    <section className="min-h-dvh flex items-center justify-center pt-16">
      <div className="max-w-6xl mx-auto px-6 grid lg:grid-cols-2 gap-16 items-center">
        <motion.div
          variants={stagger}
          initial="initial"
          animate="animate"
          className="max-w-lg"
        >
          <motion.p
            variants={fadeUp}
            transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
            className="font-body text-xs uppercase tracking-eyebrow text-bone-mid mb-6"
          >
            The menu, understood
          </motion.p>

          <motion.h1
            variants={fadeUp}
            transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
            className="font-display font-normal text-5xl md:text-6xl tracking-display text-bone leading-[1.1] mb-6"
          >
            Three questions.{' '}
            <span className="font-display italic font-light text-terracotta">
              Perfect
            </span>{' '}
            recommendations.
          </motion.h1>

          <motion.p
            variants={fadeUp}
            transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
            className="font-body text-lg text-bone-soft leading-relaxed mb-8"
          >
            Diners tap an NFC card on their table, answer three quick questions, and get
            personalised dish and drink recommendations. No app. No account. Just better ordering.
          </motion.p>

          <motion.div
            variants={fadeUp}
            transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <a href="#pilot">
              <Button size="lg">
                Join the Amsterdam pilot
                <ArrowRight className="inline ml-2 w-5 h-5" />
              </Button>
            </a>
          </motion.div>
        </motion.div>

        <div className="flex justify-center lg:justify-end">
          <NFCCard />
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      number: '01',
      title: 'Tap',
      description: 'The diner taps the NFC card on their table. No app download, no account creation.',
    },
    {
      number: '02',
      title: 'Answer',
      description: 'Three quick questions about mood, hunger, and dietary preferences. Takes 15 seconds.',
    },
    {
      number: '03',
      title: 'Order',
      description: 'Three personalised dish recommendations with paired drinks. Tap any ingredient to learn what it is.',
    },
  ];

  return (
    <section id="how-it-works" className="py-32">
      <div className="max-w-6xl mx-auto px-6">
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-body text-xs uppercase tracking-eyebrow text-bone-mid mb-4"
        >
          How it works
        </motion.p>

        <motion.h2
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
          className="font-display font-normal text-4xl md:text-5xl tracking-display text-bone mb-16 max-w-xl"
        >
          From table to{' '}
          <span className="italic font-light text-terracotta">perfect order</span>{' '}
          in under a minute.
        </motion.h2>

        <div className="grid md:grid-cols-3 gap-12">
          {steps.map((step, i) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: 1,
                delay: i * 0.15,
                ease: [0.2, 0.8, 0.2, 1],
              }}
            >
              <span className="font-display text-6xl text-line-strong font-light">
                {step.number}
              </span>
              <h3 className="font-display text-2xl tracking-display text-bone mt-4 mb-3">
                {step.title}
              </h3>
              <p className="font-body text-bone-soft leading-relaxed">
                {step.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ForRestaurants() {
  const features = [
    {
      icon: Utensils,
      title: 'Menu intelligence',
      description: 'Upload your menu. MESA extracts every dish, pairs drinks, and tags flavour profiles automatically.',
    },
    {
      icon: BarChart3,
      title: 'Weekly insights',
      description: 'See what diners crave but your menu lacks. Track beverage attach rates. Find your hidden heroes.',
    },
    {
      icon: CreditCard,
      title: 'Zero friction',
      description: 'We handle the NFC cards, the tech, the setup. You handle the food. Onboarding takes 10 minutes.',
    },
  ];

  return (
    <section id="restaurants" className="py-32 bg-bone text-cream relative overflow-hidden">
      <div className="max-w-6xl mx-auto px-6">
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-body text-xs uppercase tracking-eyebrow text-cream/50 mb-4"
        >
          For restaurants
        </motion.p>

        <motion.h2
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
          className="font-display font-normal text-4xl md:text-5xl tracking-display text-cream mb-4 max-w-2xl"
        >
          Your menu is a{' '}
          <span className="italic font-light text-terracotta-soft">goldmine</span>{' '}
          of data.
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.1, ease: [0.2, 0.8, 0.2, 1] }}
          className="font-body text-lg text-cream/70 mb-16 max-w-xl"
        >
          MESAi turns every quiz into actionable intelligence. Know what your diners want before they do.
        </motion.p>

        <div className="grid md:grid-cols-3 gap-12">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: 1,
                delay: i * 0.15,
                ease: [0.2, 0.8, 0.2, 1],
              }}
            >
              <feature.icon className="w-8 h-8 text-terracotta-soft mb-4" strokeWidth={1.5} />
              <h3 className="font-display text-xl tracking-display text-cream mb-3">
                {feature.title}
              </h3>
              <p className="font-body text-cream/60 leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  const plans = [
    {
      name: 'Starter',
      price: '199',
      description: 'For single-location restaurants getting started.',
      features: ['NFC cards (10 included)', 'Menu parsing and recommendations', 'Basic weekly insights', 'Email support'],
    },
    {
      name: 'Pro',
      price: '349',
      description: 'For restaurants serious about menu intelligence.',
      features: ['NFC cards (25 included)', 'Everything in Starter', 'Full MESAi insights dashboard', 'Cravings gap analysis', 'Waiter signals', 'Priority support'],
      featured: true,
    },
    {
      name: 'Flagship',
      price: '599',
      description: 'For restaurant groups and multi-location brands.',
      features: ['NFC cards (50 included)', 'Everything in Pro', 'Multi-location dashboard', 'Custom branded cards', 'Dedicated account manager', 'API access'],
    },
  ];

  return (
    <section className="py-32">
      <div className="max-w-6xl mx-auto px-6">
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-body text-xs uppercase tracking-eyebrow text-bone-mid mb-4 text-center"
        >
          Pricing
        </motion.p>

        <motion.h2
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
          className="font-display font-normal text-4xl md:text-5xl tracking-display text-bone mb-16 text-center"
        >
          Simple, transparent pricing.
        </motion.h2>

        <div className="grid md:grid-cols-3 gap-8">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: 1,
                delay: i * 0.15,
                ease: [0.2, 0.8, 0.2, 1],
              }}
              className={`rounded-xl p-8 ${
                plan.featured
                  ? 'bg-bone text-cream border-2 border-terracotta'
                  : 'bg-cream-light border border-line'
              }`}
            >
              <h3 className="font-display text-xl tracking-display mb-2">
                {plan.name}
              </h3>
              <div className="flex items-baseline gap-1 mb-3">
                <span className="font-display text-4xl tracking-display">&euro;{plan.price}</span>
                <span className={`font-body text-sm ${plan.featured ? 'text-cream/60' : 'text-bone-mid'}`}>
                  /month
                </span>
              </div>
              <p className={`font-body text-sm mb-6 ${plan.featured ? 'text-cream/70' : 'text-bone-soft'}`}>
                {plan.description}
              </p>
              <ul className="space-y-2.5">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className={`font-body text-sm flex items-start gap-2 ${
                      plan.featured ? 'text-cream/80' : 'text-bone-soft'
                    }`}
                  >
                    <span className="text-terracotta mt-0.5">&#8226;</span>
                    {feature}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PilotCTA() {
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = e.currentTarget;
    const data = new FormData(form);

    try {
      const res = await fetch('/api/pilot-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurant_name: data.get('restaurant_name'),
          contact_email: data.get('contact_email'),
          contact_name: data.get('contact_name'),
          city: data.get('city'),
        }),
      });

      if (res.ok) {
        toast.success('Application received. We will be in touch.');
        form.reset();
      } else {
        toast.error('Something went wrong. Please try again.');
      }
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="pilot" className="py-32 bg-cream-light">
      <div className="max-w-xl mx-auto px-6">
        <motion.h2
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
          className="font-display font-normal text-4xl tracking-display text-bone mb-4 text-center"
        >
          Join the Amsterdam{' '}
          <span className="italic font-light text-terracotta">pilot</span>.
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.1, ease: [0.2, 0.8, 0.2, 1] }}
          className="font-body text-bone-soft text-center mb-10"
        >
          Five restaurants. Six months free. Be first.
        </motion.p>

        <motion.form
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <input
            name="restaurant_name"
            type="text"
            required
            placeholder="Restaurant name"
            className="w-full px-4 py-3 rounded-xl bg-cream border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
          />
          <input
            name="contact_name"
            type="text"
            placeholder="Your name"
            className="w-full px-4 py-3 rounded-xl bg-cream border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
          />
          <input
            name="contact_email"
            type="email"
            required
            placeholder="Email address"
            className="w-full px-4 py-3 rounded-xl bg-cream border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
          />
          <input
            name="city"
            type="text"
            placeholder="City"
            defaultValue="Amsterdam"
            className="w-full px-4 py-3 rounded-xl bg-cream border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
          />
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? 'Submitting...' : 'Apply for the pilot'}
          </Button>
        </motion.form>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="py-12 border-t border-line">
      <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <Wordmark size="sm" />
        <p className="font-body text-sm text-bone-mid">
          Built by Numina Labs. Amsterdam.
        </p>
      </div>
    </footer>
  );
}
