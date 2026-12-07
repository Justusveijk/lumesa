import { useSyncExternalStore } from 'react';
import { demoMode } from './config';
import { registerForTableNews, tellTable } from './push';
import { supabase } from './supabase';

/**
 * Tables: the people you eat with, named by you ("Uni crew", "Mum & Dad").
 * Each table has seats, an invite code, and a vote on where to go next.
 * On the server they're called crews (see server/supabase/migrations/0005_tables.sql).
 */
export type Seat = { id: string; me: boolean; name: string | null; handle: string | null };
export type Place = { id: string; name: string; votes: number; mine: boolean };
export type Day = { id: string; day: string; part: 'lunch' | 'evening'; votes: number; mine: boolean };
export type Crew = { id: string; name: string; code: string; owner: boolean; seats: number; members: Seat[]; places: Place[]; days: Day[] };

export const START_SEATS = 4; // a new table's chairs
export const MAX_SEATS = 12;
export const MAX_TABLES = 6; // what fits on the floor

export class CrewError extends Error {
  constructor(public kind: 'signed-out' | 'no-such-table' | 'full' | 'too-many' | 'offline') {
    super(kind);
  }
}

type State = { crews: Crew[]; loaded: boolean; busy: boolean };
let state: State = { crews: [], loaded: false, busy: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useCrews = () => useSyncExternalStore(subscribe, () => state);

const kindOf = (message: string): CrewError['kind'] =>
  /not signed in|JWT|auth/i.test(message) ? 'signed-out' : /no such table/.test(message) ? 'no-such-table' : /table full/.test(message) ? 'full' : /too many/.test(message) ? 'too-many' : 'offline';

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new CrewError('signed-out');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new CrewError(kindOf(error.message));
  return data as T;
}

/* In demo mode (Expo Go without a server) tables live on this phone only, so the screens can be tried. */
let demo: Crew[] = [];
const demoCode = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const demoMe: Seat = { id: 'me', me: true, name: null, handle: null };
const demoApi = {
  list: async () => demo,
  create: async (name: string) => {
    demo = [...demo, { id: `crew-${Date.now()}`, name, code: demoCode(), owner: true, seats: START_SEATS, members: [demoMe], places: [], days: [] }];
  },
  join: async () => {
    throw new CrewError('no-such-table');
  },
  leave: async (id: string) => {
    demo = demo.filter((c) => c.id !== id);
  },
  rename: async (id: string, name: string) => {
    demo = demo.map((c) => (c.id === id ? { ...c, name } : c));
  },
  suggest: async (id: string, place: string) => {
    demo = demo.map((c) =>
      c.id !== id || c.places.some((p) => p.name.toLowerCase() === place.toLowerCase())
        ? c
        : { ...c, places: [...c.places, { id: `p-${Date.now()}`, name: place, votes: 1, mine: true }] },
    );
  },
  vote: async (placeId: string) => {
    demo = demo.map((c) => ({ ...c, places: c.places.map((p) => (p.id === placeId ? { ...p, mine: !p.mine, votes: p.votes + (p.mine ? -1 : 1) } : p)) }));
  },
  removePlace: async (placeId: string) => {
    demo = demo.map((c) => ({ ...c, places: c.places.filter((p) => p.id !== placeId) }));
  },
  setSeats: async (id: string, n: number) => {
    demo = demo.map((c) => (c.id === id ? { ...c, seats: Math.min(MAX_SEATS, Math.max(2, c.members.length, n)) } : c));
  },
  suggestDay: async (id: string, day: string, part: Day['part']) => {
    demo = demo.map((c) =>
      c.id !== id || c.days.some((d) => d.day === day && d.part === part)
        ? c
        : { ...c, days: [...c.days, { id: `d-${Date.now()}`, day, part, votes: 1, mine: true }].sort((a, b) => a.day.localeCompare(b.day)) },
    );
  },
  voteDay: async (dayId: string) => {
    demo = demo.map((c) => ({ ...c, days: c.days.map((d) => (d.id === dayId ? { ...d, mine: !d.mine, votes: d.votes + (d.mine ? -1 : 1) } : d)) }));
  },
};

const serverApi = {
  list: () => rpc<Crew[]>('my_crews'),
  create: (name: string) => rpc('create_crew', { crew_name: name }),
  join: (code: string) => rpc<{ id: string }>('join_crew', { invite: code }),
  leave: (id: string) => rpc('leave_crew', { c: id }),
  rename: (id: string, name: string) => rpc('rename_crew', { c: id, crew_name: name }),
  suggest: (id: string, place: string) => rpc('suggest_place', { c: id, place }),
  vote: (placeId: string) => rpc('toggle_vote', { p: placeId }),
  removePlace: (placeId: string) => rpc('remove_place', { p: placeId }),
  setSeats: (id: string, n: number) => rpc('set_seats', { c: id, n }),
  suggestDay: (id: string, day: string, part: Day['part']) => rpc('suggest_day', { c: id, d: day, p: part }),
  voteDay: (dayId: string) => rpc('toggle_day', { p: dayId }),
};

const api = demoMode ? demoApi : serverApi;

export async function refreshCrews() {
  try {
    const list = await api.list();
    // Older servers (before migration 0006) don't send chairs or days.
    set({ crews: (list ?? []).map((c) => ({ ...c, seats: c.seats ?? Math.min(MAX_SEATS, Math.max(START_SEATS, c.members.length + 1)), days: c.days ?? [] })), loaded: true });
  } catch {
    set({ loaded: true });
  }
}

/** Runs a change, then reloads, so every screen shows the same tables. */
async function change(run: () => Promise<unknown>) {
  set({ busy: true });
  try {
    await run();
    await refreshCrews();
  } finally {
    set({ busy: false });
  }
}

export const crews = {
  create: async (name: string) => {
    await change(() => api.create(name.trim()));
    // A table is where notifications earn their place: ask now.
    registerForTableNews(true);
  },
  join: async (code: string): Promise<string | undefined> => {
    let id: string | undefined;
    await change(async () => {
      const joined = await api.join(code.trim().toUpperCase());
      id = (joined as { id?: string } | undefined)?.id;
    });
    if (id) tellTable(id, 'joined');
    registerForTableNews(true);
    return id;
  },
  leave: (id: string) => change(() => api.leave(id)),
  rename: (id: string, name: string) => change(() => api.rename(id, name.trim())),
  suggest: async (id: string, place: string) => {
    await change(() => api.suggest(id, place.trim()));
    tellTable(id, 'place', place.trim());
  },
  vote: (placeId: string) => change(() => api.vote(placeId)),
  removePlace: (placeId: string) => change(() => api.removePlace(placeId)),
  setSeats: (id: string, n: number) => change(() => api.setSeats(id, n)),
  suggestDay: async (id: string, day: string, part: Day['part']) => {
    await change(() => api.suggestDay(id, day, part));
    tellTable(id, 'day', `${dayLabel(day)}, ${part}`);
  },
  voteDay: (dayId: string) => change(() => api.voteDay(dayId)),
};

/** Forget everything when someone logs out. */
export function clearCrews() {
  demo = [];
  set({ crews: [], loaded: false });
}

export const seatName = (s: Seat, you: string) => (s.me ? you : s.name || (s.handle ? `@${s.handle}` : '?'));
export const initial = (s: Seat, you: string) => seatName(s, you).replace('@', '').slice(0, 1).toUpperCase();

/** The place most of the table wants, if there's a clear favourite. */
export const leader = (c: Crew): Place | null => {
  const sorted = [...c.places].sort((a, b) => b.votes - a.votes);
  return sorted[0] && sorted[0].votes > 0 && (!sorted[1] || sorted[0].votes > sorted[1].votes) ? sorted[0] : null;
};

export const inviteLink = (c: Crew) => `lumesa://join?code=${c.code}`;

/** The day most of the table can make, if there's a clear favourite. */
export const leaderDay = (c: Crew): Day | null => {
  const sorted = [...c.days].sort((a, b) => b.votes - a.votes);
  return sorted[0] && sorted[0].votes > 0 && (!sorted[1] || sorted[0].votes > sorted[1].votes) ? sorted[0] : null;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** "Fri 11 Dec" from "2026-12-11", read as a local day. */
export const dayLabel = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};
/** When the meal starts and ends: lunch 12:30 to 14:30, evening 19:00 to 21:30. */
export const dayTimes = (day: Day) => {
  const [y, m, d] = day.day.split('-').map(Number);
  return day.part === 'lunch'
    ? { start: new Date(y, m - 1, d, 12, 30), end: new Date(y, m - 1, d, 14, 30) }
    : { start: new Date(y, m - 1, d, 19, 0), end: new Date(y, m - 1, d, 21, 30) };
};

/** One line under a table on the floor. */
export const statusOf = (c: Crew, copy: { alone: string; noVotes: string; tie: string; leads: (place: string) => string }) => {
  if (c.members.length === 1) return copy.alone;
  const top = leader(c);
  if (top) return copy.leads(top.name);
  return c.places.some((p) => p.votes > 0) ? copy.tie : copy.noVotes;
};
