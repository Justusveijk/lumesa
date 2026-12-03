import { router } from 'expo-router';

/** Shows the lamp with one line for a moment, then moves on. `size` grows as MESA gets to know the person. */
export const pulseTo = (text: string, next: string, size: 1 | 2 | 3) =>
  router.replace({ pathname: '/pulse', params: { text, next, size: String(size) } });

/** Lets the lamp in the tab bar trigger the camera on the scan screen. */
type Listener = () => void;
const scanListeners = new Set<Listener>();
export const scanBus = {
  emit: () => scanListeners.forEach((l) => l()),
  on: (l: Listener) => {
    scanListeners.add(l);
    return () => {
      scanListeners.delete(l);
    };
  },
};

/** The menu photos waiting to be read, one per page. Kept in memory only; never saved. */
export const pending: { images: string[] } = { images: [] };

/** A menu rarely needs more pages than this, and each one costs time and money to read. */
export const MAX_PAGES = 6;

/** Room to leave at the bottom of a tab screen so the floating bar never covers content. */
export const BAR_SPACE = 96;
