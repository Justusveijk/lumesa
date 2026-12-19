import { cleanFriendVisits, type FriendVisit } from '../engine/friends';
import { demoMode } from './config';
import { supabase } from './supabase';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Friends were here (Lumesa+): friends from your tables who shared their visits and ate at this
 * place, newest first. The server checks who may see what (migrations/0016_friends_here.sql).
 * Quietly returns nothing when offline, signed out, or for a menu that has no place on the server.
 */
export async function friendsHere(restaurantId: string, scanId?: string): Promise<FriendVisit[]> {
  if (demoMode) {
    return restaurantId === 'demo-cafe-linde' ? [{ name: 'Sam', dish: 'lamb shoulder', verdict: 'right', at: new Date().toISOString() }] : [];
  }
  if (!supabase || !UUID.test(restaurantId)) return [];
  try {
    const { data, error } = await supabase.rpc('friends_here', {
      p_restaurant: restaurantId,
      p_scan: scanId && UUID.test(scanId) ? scanId : null,
    });
    return error ? [] : cleanFriendVisits(data);
  } catch {
    return [];
  }
}
