import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { notFound } from 'next/navigation';
import { IntentSelector } from './IntentSelector';

export default async function RestaurantEntry({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { data: restaurant } = await getSupabaseAdmin()
    .from('restaurants')
    .select('id, name, slug')
    .eq('slug', slug)
    .single();

  if (!restaurant) notFound();

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 py-12">
      <div className="text-center max-w-md">
        <p className="font-body text-xs uppercase tracking-eyebrow text-bone-mid mb-6">
          Welcome to
        </p>

        <h1 className="font-display font-normal text-4xl md:text-5xl tracking-display text-bone mb-4 leading-tight">
          {restaurant.name}
        </h1>

        <p className="font-body text-lg text-bone-soft mb-12">
          Three questions. We will find what suits you.
        </p>

        <IntentSelector slug={slug} restaurantId={restaurant.id} />
      </div>
    </div>
  );
}
