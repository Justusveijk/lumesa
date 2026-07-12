import { redirect } from 'next/navigation';
import { getUserAndRestaurant } from '@/lib/auth';
import { DashboardNav } from '@/components/dashboard/DashboardNav';
import '@/styles/dashboard.css';

// Gated by proxy.ts (auth). Here we enforce onboarding completion: a chef with
// no restaurant or a restaurant still onboarding goes back to /onboarding.
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, email, restaurant } = await getUserAndRestaurant();
  if (!userId) redirect('/login?next=/dashboard');
  if (!restaurant || restaurant.status === 'onboarding') redirect('/onboarding');

  // Pilot window (90 days from go-live / sign-up) and avatar initials for the
  // topbar, matching the mock.
  const pilotEnd = new Date(
    new Date(restaurant.went_live_at ?? restaurant.created_at).getTime() +
      90 * 24 * 60 * 60 * 1000
  );
  const daysLeft = Math.max(
    0,
    Math.ceil((pilotEnd.getTime() - new Date().getTime()) / (24 * 60 * 60 * 1000))
  );
  const pilotLabel = `Pilot · ${daysLeft} days left`;
  const initials = (email ?? 'me').replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase() || 'ME';

  return (
    <div className="dash-shell min-h-dvh">
      <DashboardNav
        restaurantName={restaurant.name}
        pilotLabel={pilotLabel}
        initials={initials}
      />
      <main
        className="dash"
        style={{ paddingTop: 'clamp(28px,4vw,44px)', paddingBottom: 40 }}
      >
        {children}
      </main>
    </div>
  );
}
