import { getUserAndRestaurant } from '@/lib/auth';
import { SettingsForm } from '@/components/dashboard/SettingsForm';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const { restaurant } = await getUserAndRestaurant();
  if (!restaurant) return null;

  // Pilot window placeholder (spec §11): 90 days from go-live (or sign-up).
  const start = new Date(restaurant.went_live_at ?? restaurant.created_at);
  const until = new Date(start.getTime() + 90 * 24 * 60 * 60 * 1000);
  const pilotUntil = until.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl tracking-display text-bone">Settings</h1>
      <SettingsForm restaurant={restaurant} pilotUntil={pilotUntil} />
    </div>
  );
}
