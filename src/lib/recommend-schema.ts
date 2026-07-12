import { z } from 'zod';
import { EU_ALLERGENS } from './constants';

// Single source of truth for the /api/recommend request contract, shared by the
// route (runtime validation) and DinerFlow (compile-time type), so the payload
// and schema can never silently drift apart again.
//
// NOTE: we validate restaurantId as a LOOSE uuid (any 8-4-4-4-12 hex). zod v4's
// `.uuid()` enforces the RFC version/variant nibbles, which rejects our fixed
// placeholder seed UUIDs (e.g. b0000000-0000-0000-0000-000000000001). The DB
// lookup is the real existence check; a format check is all we need here.
const uuidLoose = z
  .string()
  .regex(
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
    'Invalid restaurant id'
  );

export const answersSchema = z.object({
  mood: z.string().optional(),
  hunger: z.enum(['light', 'regular', 'hungry']).optional(),
  occasion: z.string().optional(),
  spice: z.number().int().min(0).max(3).optional(),
  diets: z.array(z.string()).optional(),
  avoid_allergens: z.array(z.enum(EU_ALLERGENS)).optional(),
});

export const recommendRequestSchema = z.object({
  restaurantId: uuidLoose,
  answers: answersSchema,
});

export type RecommendAnswers = z.infer<typeof answersSchema>;
export type RecommendRequest = z.infer<typeof recommendRequestSchema>;
