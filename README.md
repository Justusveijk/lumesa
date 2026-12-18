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
- `npm run learning` runs the does-it-learn simulation below.

## How it chooses (short version)

1. The server reads the menu once and describes each dish with words from a fixed list (`src/engine/types.ts`).
2. Your taste is a weight per word. Every swipe, and every "was I right?", nudges the weights.
3. Food rules remove dishes first. Then each dish gets a score, on the phone.
4. N°1 is the best score, N°2 is the best dish that isn't a near-copy, N°3 is the wildcard.
5. Lumesa's line is written from the words that actually drove the pick (`src/engine/lines.ts`).

## The machine learning in it

Lumesa learns each person's taste on their own phone. Two models work together:

- **Reading (a language model, on the server).** An Anthropic model turns a photo or PDF of a menu into dishes, each described with 3 to 6 words from a fixed list of 30 features (`server/supabase/functions/_shared/menu.ts`). Anything outside the list is dropped, so the output is a clean feature vector per dish.
- **Taste (online logistic regression, on the phone).** A person's taste is a weight per feature plus a bias (`src/engine/taste.ts`). The chance they like a dish is the logistic function of the weighted sum of its features. Every swipe in the taste test, and every "Was I right?" after a meal, is one labelled example: the weights take one gradient step towards the answer (`learn`, `verdict`). There's no training run and no server: the model updates the moment someone answers, and their data never has to leave the phone.
- **Choosing.** N°1 is the highest predicted score. N°2 is the best dish that is not a near-copy of N°1 (feature overlap below 0.6). N°3 trades predicted score against novelty, so the model keeps exploring instead of only confirming what it already knows.

### Does it learn?

`src/engine/learning.ts` simulates 400 diners whose real taste is hidden from the model. Each one does the swipe test, then eats 12 meals from made-up menus and answers "Was I right?" honestly, with one answer in ten flipped as noise. After each meal it measures how good N°1 really was (1 = the best dish on that menu, 0 = the worst):

| Meal | Learning | Swipe test only | Random dish | N°1 in their real top third |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0.66 | 0.66 | 0.53 | 57% |
| 4 | 0.68 | 0.66 | 0.49 | 60% |
| 8 | 0.72 | 0.65 | 0.50 | 65% |
| 12 | 0.78 | 0.66 | 0.49 | 74% |

The swipe test alone already beats a random dish, and every "Was I right?" makes the next pick better. `src/engine/learning.test.ts` checks both on every `npm test`. The diners and menus are simulated, so this shows the method works, not how real people behave; real "Was I right?" answers are the next measure.

