import { getSupabaseAdmin } from './supabase/admin';

export async function computeWeeklyInsights(restaurantId: string) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const weekOf = new Date().toISOString().split('T')[0];

  const { data: sessions } = await getSupabaseAdmin()
    .from('quiz_sessions')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .gte('created_at', weekAgo);

  if (!sessions || sessions.length === 0) return;

  const totalQuizzes = sessions.length;

  // Beverage attach rate
  const withDrinkIntent = sessions.filter(
    (s) => s.diner_intent === 'both' || s.diner_intent === 'drinks'
  ).length;
  const bevAttachRate = totalQuizzes > 0 ? (withDrinkIntent / totalQuizzes) * 100 : 0;

  // Top recommended dishes
  const dishCounts: Record<string, number> = {};
  for (const session of sessions) {
    for (const dishId of session.recommended_dish_ids || []) {
      dishCounts[dishId] = (dishCounts[dishId] || 0) + 1;
    }
  }
  const topRecommended = Object.entries(dishCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([dish_id, count]) => ({ dish_id, count }));

  // Cravings gap: most requested vibe tags
  const vibeCounts: Record<string, number> = {};
  for (const session of sessions) {
    for (const tag of session.vibe_tags || []) {
      vibeCounts[tag] = (vibeCounts[tag] || 0) + 1;
    }
  }
  const cravingsGap = Object.entries(vibeCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag, count]) => ({ tag, count }));

  await getSupabaseAdmin().from('insights').upsert(
    {
      restaurant_id: restaurantId,
      week_of: weekOf,
      total_quizzes: totalQuizzes,
      bev_attach_rate: bevAttachRate,
      top_recommended: topRecommended,
      cravings_gap: cravingsGap,
      hidden_heroes: [],
    },
    { onConflict: 'restaurant_id,week_of' }
  );
}
