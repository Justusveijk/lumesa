import { createClient } from '@/lib/supabase/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Restaurant } from '@/types/db';

// For route handlers: returns the authed client + user, or null when signed out.
// All owner-scoped writes go through this client so RLS enforces ownership.
export async function requireUser(): Promise<{
  supabase: SupabaseClient;
  user: User;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return { supabase, user };
}

// Resolves the signed-in user and their (single) restaurant via the authed
// server client, so RLS scopes the read to rows they own. Used by onboarding
// and the dashboard. Returns nulls when unauthenticated / no restaurant yet.
export async function getUserAndRestaurant(): Promise<{
  userId: string | null;
  email: string | null;
  restaurant: Restaurant | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { userId: null, email: null, restaurant: null };

  const { data: restaurant } = await supabase
    .from('restaurants')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? null,
    restaurant: (restaurant as Restaurant) ?? null,
  };
}
