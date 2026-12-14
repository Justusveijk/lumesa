import { cafeLinde } from '../data/demoMenus';
import { CONTAINS, DRINK_STYLES, FEATURES, STYLE_NAMES, type Contains, type Dish, type DrinkStyle, type Feature, type Menu } from '../engine/types';
import { config, demoMode } from './config';

export class MenuError extends Error {
  constructor(public kind: 'unreadable' | 'not-a-menu' | 'offline' | 'too-big') {
    super(kind);
  }
}

export interface MenuService {
  /** Reads a menu from one photo per page. Each is a base64 JPEG without the data-URL prefix. */
  read(input: { images: string[]; pdf?: string | null; place?: PlaceRef | null; plus?: boolean }): Promise<Menu>;
  /** Tells the server which real place a menu that was just scanned belongs to. Quietly does nothing on failure. */
  link(scanId: string, place: PlaceRef): Promise<void>;
}

/** A real place from Apple Maps: what the server needs to file a menu under it. */
export type PlaceRef = { id: string; name: string; address: string; lat: number; lng: number };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Returns the sample menu, so the whole flow works with no server. */
export const demoMenuService: MenuService = {
  async read() {
    await wait(1200);
    return { ...cafeLinde, scannedAt: new Date().toISOString(), firstScan: true };
  },
  async link() {},
};

const SECTIONS = ['starter', 'main', 'side', 'dessert', 'drink'] as const;
const KINDS = ['red', 'white', 'rose', 'sparkling', 'beer', 'cocktail', 'soft'] as const;

/** Never trust the server's shape blindly: keep only what the engine understands. */
export function cleanMenu(raw: unknown): Menu {
  const r = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(r.dishes) ? r.dishes : [];
  const dishes: Dish[] = [];
  list.forEach((item, i) => {
    const d = (item ?? {}) as Record<string, unknown>;
    if (typeof d.name !== 'string' || d.name.trim() === '') return;
    const section = SECTIONS.includes(d.section as Dish['section']) ? (d.section as Dish['section']) : 'main';
    const only = <T extends string>(value: unknown, allowed: readonly T[]) =>
      (Array.isArray(value) ? value : []).filter((x): x is T => allowed.includes(x as T));
    const dish: Dish = {
      id: typeof d.id === 'string' && d.id ? d.id : `dish-${i}`,
      name: d.name.trim(),
      section,
      price: typeof d.price === 'string' ? d.price : undefined,
      features: only<Feature>(d.features, FEATURES),
      contains: only<Contains>(d.contains, CONTAINS),
      mayContain: only<Contains>(d.mayContain, CONTAINS),
    };
    if (section === 'drink' && KINDS.includes(d.drinkKind as (typeof KINDS)[number])) dish.drinkKind = d.drinkKind as Dish['drinkKind'];
    if (dish.drinkKind && STYLE_NAMES.includes(d.drinkStyle as DrinkStyle) && DRINK_STYLES[d.drinkStyle as DrinkStyle] === dish.drinkKind) dish.drinkStyle = d.drinkStyle as DrinkStyle;
    if (d.recommended === true && section !== 'drink') dish.recommended = true;
    if (section === 'drink' && typeof d.note === 'string' && d.note.trim()) dish.note = d.note.trim().slice(0, 140);
    if (section !== 'drink' && typeof d.about === 'string' && d.about.trim()) dish.about = d.about.trim().slice(0, 140);
    dishes.push(dish);
  });
  if (dishes.filter((d) => d.section !== 'drink').length === 0) throw new MenuError('not-a-menu');
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `menu-${Date.now()}`,
    place: typeof r.place === 'string' ? r.place.trim() : '',
    source: 'scan',
    scannedAt: new Date().toISOString(),
    firstScan: r.firstScan === true,
    sharing: r.sharing === true,
    dishes,
  };
}

export const remoteMenuService: MenuService = {
  async read({ images, pdf, place, plus }) {
    let res: Response;
    try {
      res = await fetch(`${config.apiUrl}/read-menu`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) },
        // plus: Lumesa+ (and testers) get the fast read, when the server's fastRead switch says so.
        body: JSON.stringify({ ...(pdf ? { pdf } : { images }), ...(place ? { place } : {}), ...(plus ? { plus: true } : {}) }),
      });
    } catch {
      throw new MenuError('offline');
    }
    if (res.status === 422) throw new MenuError('not-a-menu');
    if (res.status === 413) throw new MenuError('too-big');
    if (!res.ok) throw new MenuError('unreadable');
    const raw = (await res.json()) as { menuId?: unknown; linked?: unknown };
    const menu = cleanMenu(raw);
    if (typeof raw.menuId === 'string') menu.scanId = raw.menuId;
    menu.linked = raw.linked === true;
    return menu;
  },
  async link(scanId, place) {
    try {
      await fetch(`${config.apiUrl}/read-menu`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) },
        body: JSON.stringify({ link: { menuId: scanId, place } }),
      });
    } catch {
      // The menu stays filed by name; nothing the person needs to know.
    }
  },
};

export const menuService: MenuService = demoMode ? demoMenuService : remoteMenuService;
