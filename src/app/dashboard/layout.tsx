import { redirect } from 'next/navigation';
import { getUserAndRestaurant } from '@/lib/auth';
import { DashboardNav } from '@/components/dashboard/DashboardNav';

// Gated by proxy.ts (auth). Here we enforce onboarding completion: a chef with
// no restaurant or a restaurant still onboarding goes back to /onboarding (§6).
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, restaurant } = await getUserAndRestaurant();
  if (!userId) redirect('/login?next=/dashboard');
  if (!restaurant || restaurant.status === 'onboarding') redirect('/onboarding');

  return (
    <div className="min-h-dvh">
      <DashboardNav />
      <main className="mx-auto max-w-4xl px-6 py-10">{children}</main>
    </div>
  );
}
