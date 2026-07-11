import { notFound } from 'next/navigation';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { DinerFlow, type MenuItem } from '@/components/diner/DinerFlow';
import type { Dish } from '@/types/db';

export const dynamic = 'force-dynamic';

// Public diner entry (spec §10). Server-fetches the restaurant + active menu via
// the service role so there is no auth roundtrip and the anon key never reads
// across tenants.
export default async function RestaurantEntry({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const admin = getSupabaseAdmin();

  const { data: restaurant } = await admin
    .from('restaurants')
    .select('id, name, slug, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!restaurant) notFound();

  if (restaurant.status !== 'live') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-3xl tracking-display text-bone">
          {restaurant.name}
        </h1>
        <p className="mt-3 font-body text-bone-soft">
          This menu is not live yet. Please check back soon.
        </p>
      </div>
    );
  }

  const { data: dishes } = await admin
    .from('dishes')
    .select('*')
    .eq('restaurant_id', restaurant.id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  const menu: MenuItem[] = (dishes ?? []).map((d: Dish) => ({
    id: d.id,
    name: d.name,
    description: d.description,
    price: d.price,
    category: d.category,
  }));

  return (
    <DinerFlow
      restaurantId={restaurant.id}
      restaurantName={restaurant.name}
      menu={menu}
    />
  );
}
