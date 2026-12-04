# Lumesa

The friend who reads the menu so you don't have to. Version one, built with Expo (React Native).
The name lives in `app.json` (name, bundle identifier `app.numinalabs.lumesa`) and `src/copy/en.ts`.

## Run it on your phone

1. Install Node 20 or newer, and the **Expo Go** app on your iPhone.
2. In this folder: `npm install`
3. `npx expo start`, then scan the QR code with your phone's camera.

With no `.env` file the app runs in **demo mode**: every scan returns the sample menu (Café Linde),
and sign-in and purchases are pretend and stay on the phone. Everything else is real: the taste
engine, the food rules, the picks, the lamp, feedback and history.

If Expo Go says the project needs a newer or older version, this project is on Expo SDK 58.

## What's where

| Folder | What it holds |
| --- | --- |
| `src/app` | One file per screen. `(onboarding)` is the first run, `(tabs)` are the five tabs. |
| `src/copy/en.ts` | Every sentence Lumesa says, in one file, with the voice rule at the top. |
| `src/engine` | How Lumesa chooses. Pure functions with tests. No screen code. |
| `src/components` | The lamp and the shared interface pieces. |
| `src/services` | Menu reading, accounts and payments. Each has a demo version and a slot for the real one. |
| `src/state/store.ts` | What the app remembers on the phone. |
| `src/theme` | Day, night and reveal colours, fonts. |
| `server` | The menu reader (a Supabase function) and the database tables for later features. |
| `docs/SETUP.md` | What still needs your own accounts, step by step. |

## Checks

- `npm test` runs the taste engine tests.
- `npm run typecheck` checks the whole app.

## How it chooses (short version)

1. The server reads the menu once and describes each dish with words from a fixed list (`src/engine/types.ts`).
2. Your taste is a weight per word. Every swipe, and every "was I right?", nudges the weights.
3. Food rules remove dishes first. Then each dish gets a score, on the phone.
4. N°1 is the best score, N°2 is the best dish that isn't a near-copy, N°3 is the wildcard.
5. Lumesa's line is written from the words that actually drove the pick (`src/engine/lines.ts`).
