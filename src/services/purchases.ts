import Constants from 'expo-constants';
import { Platform } from 'react-native';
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
  /** Whether Lumesa+ is active right now, or null when the store can't be asked. Checked at start-up. */
  isSubscribed(): Promise<boolean | null>;
  /** Ties purchases to the signed-in account, so they follow the person to a new phone. */
  identify(userId: string | null): Promise<void>;
  /**
   * Calls back whenever the store says Lumesa+ started or stopped while the app is open (a renewal,
   * an expiry, a purchase finished in the background). Returns a function that stops listening.
   */
  onChange(listener: (active: boolean) => void): () => void;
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
  async isSubscribed() {
    return null;
  },
  async identify() {},
  onChange() {
    return () => {};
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
  async isSubscribed() {
    return null;
  },
  async identify() {},
  onChange() {
    return () => {};
  },
};

/** The RevenueCat entitlement that means "has Lumesa+". */
const ENTITLEMENT = 'plus';

type RC = typeof import('react-native-purchases').default;

/**
 * Real purchases through RevenueCat and the App Store. Needs a real build (not Expo Go) and
 * EXPO_PUBLIC_REVENUECAT_IOS_KEY. Offering: the current one, with the monthly and annual packages
 * and a custom package called "pack" for 3 extra picks. Entitlement: "plus". See docs/SETUP.md.
 */
function revenueCat(apiKey: string): PurchaseService {
  let rc: RC | null = null;
  const client = (): RC => {
    if (!rc) {
      rc = (require('react-native-purchases') as { default: RC }).default;
      rc.configure({ apiKey });
    }
    return rc;
  };
  const packageFor = async (id: ProductId) => {
    const offering = (await client().getOfferings()).current;
    if (!offering) throw new PurchasesNotConfigured();
    const pkg = id === 'year' ? offering.annual : id === 'month' ? offering.monthly : offering.availablePackages.find((p) => p.identifier === 'pack');
    if (!pkg) throw new PurchasesNotConfigured();
    return pkg;
  };
  const active = (info: { entitlements: { active: Record<string, unknown> } }) => !!info.entitlements.active[ENTITLEMENT];
  return {
    available: true,
    async products() {
      const offering = (await client().getOfferings()).current;
      if (!offering) return fallbackProducts;
      const out: Product[] = [];
      if (offering.annual) out.push({ id: 'year', price: offering.annual.product.priceString, perMonth: offering.annual.product.pricePerMonthString ?? undefined });
      if (offering.monthly) out.push({ id: 'month', price: offering.monthly.product.priceString });
      const pack = offering.availablePackages.find((p) => p.identifier === 'pack');
      if (pack) out.push({ id: 'pack', price: pack.product.priceString });
      return out.length > 0 ? out : fallbackProducts;
    },
    async purchase(id) {
      try {
        const { customerInfo } = await client().purchasePackage(await packageFor(id));
        if (id === 'pack') return { kind: 'pack', picks: config.packPicks };
        // The sandbox can take a moment to show a fresh subscription: ask once more before calling it failed.
        if (!active(customerInfo) && !active(await client().getCustomerInfo())) throw new Error('not active');
        return { kind: 'sub' };
      } catch (e) {
        if ((e as { userCancelled?: boolean }).userCancelled) throw new PurchaseCancelled();
        throw e;
      }
    },
    async restore() {
      return active(await client().restorePurchases()) ? { kind: 'sub' } : null;
    },
    async isSubscribed() {
      try {
        return active(await client().getCustomerInfo());
      } catch {
        return null;
      }
    },
    async identify(userId) {
      try {
        if (userId) await client().logIn(userId);
        else await client().logOut();
      } catch {
        // Logging out an anonymous user throws; nothing to do.
      }
    },
    onChange(listener) {
      const rc = client();
      const cb = (info: { entitlements: { active: Record<string, unknown> } }) => listener(active(info));
      rc.addCustomerInfoUpdateListener(cb);
      return () => {
        rc.removeCustomerInfoUpdateListener(cb);
      };
    },
  };
}

const rcKey = Platform.OS === 'ios' ? (process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '') : (process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '');
const inExpoGo = Constants.appOwnership === 'expo';

export const purchases: PurchaseService = demoMode ? demoPurchases : rcKey && !inExpoGo ? revenueCat(rcKey) : notConnected;
