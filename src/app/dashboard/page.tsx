import { Wordmark } from '@/components/brand/Wordmark';

export default function DashboardPage() {
  return (
    <div className="min-h-dvh px-6 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-12">
          <Wordmark variant="mesai" size="sm" />
          <a
            href="/login"
            className="font-body text-sm text-bone-mid hover:text-bone transition-colors"
          >
            Sign out
          </a>
        </div>

        <h1 className="font-display font-normal text-3xl tracking-display text-bone mb-2">
          Dashboard
        </h1>
        <p className="font-body text-bone-soft mb-10">
          Your restaurant overview. Insights and management coming in Phase 2.
        </p>

        <div className="grid md:grid-cols-2 gap-6">
          <StatCard label="Quizzes this week" value="--" />
          <StatCard label="Beverage attach rate" value="--%" />
          <StatCard label="Top recommended" value="--" />
          <StatCard label="Active dishes" value="--" />
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-cream-light border border-line rounded-xl p-6">
      <p className="font-body text-sm text-bone-mid mb-1">{label}</p>
      <p className="font-display text-3xl tracking-display text-bone">{value}</p>
    </div>
  );
}
