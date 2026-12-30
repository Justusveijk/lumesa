import { demoMode } from './config';
import { supabase } from './supabase';

/** Why someone reports a table or a person. The server knows the same four (migrations/0018_reports.sql). */
export const REASONS = ['offensive', 'bothering', 'spam', 'other'] as const;
export type Reason = (typeof REASONS)[number];

/**
 * Sends a report to Lumesa. Nobody at the table hears about it. Leave `personId` out to report the table itself.
 * Throws when it didn't arrive, so the page can offer email instead.
 */
export async function sendReport(input: { crewId: string; personId: string | null; reason: Reason; details: string }): Promise<void> {
  if (demoMode) return;
  if (!supabase) throw new Error('signed out');
  const { error } = await supabase.rpc('report_crew', { c: input.crewId, person: input.personId, why: input.reason, note: input.details.trim() || null });
  if (error) throw new Error(error.message);
}
