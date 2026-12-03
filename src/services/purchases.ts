import { config, demoMode } from './config';

export type ProductId = 'year' | 'month' | 'pack';
export type Product = { id: ProductId; price: string; perMonth?: string };

/** What a purchase gives: a subscription, or a number of extra picks. */
export type Grant = { kind: 'sub' } | { kind: 'pack'; picks: number };

export class PurchaseCancelled extends Error {}
export class PurchasesNotConfigured extends Error {}

/**
 * The one place money changes hands.
 * Screens only call these functions, so connecting the App Store changes nothing else.
 * See docs/SETUP.md for connecting RevenueCat.
 */
export interface PurchaseService {
  readonly available: boolean;
  products(): Promise<Product[]>;
  purchase(id: ProductId): Promise<Grant>;
  /** Returns what the account already owns, or null. Apple requires a restore button. */
  restore(): Promise<Grant | null>;
}

const fallbackProducts: Product[] = [
  { id: 'year', price: config.prices.year, perMonth: config.prices.yearPerMonth },
  { id: 'month', price: config.prices.month },
  { id: 'pack', price: config.prices.pack },
];

/** Pretend purchases: nothing is charged. For trying the flow before the store is connected. */
const demoPurchases: PurchaseService = {
  available: true,
  async products() {
    return fallbackProducts;
  },
  async purchase(id) {
    return id === 'pack' ? { kind: 'pack', picks: config.packPicks } : { kind: 'sub' };
  },
  async restore() {
    return null;
  },
};

/** Used when a server is set but the store isn't connected: show prices, refuse to "sell". */
const notConnected: PurchaseService = {
  available: false,
  async products() {
    return fallbackProducts;
  },
  async purchase() {
    throw new PurchasesNotConfigured();
  },
  async restore() {
    throw new PurchasesNotConfigured();
  },
};

export const purchases: PurchaseService = demoMode ? demoPurchases : notConnected;
