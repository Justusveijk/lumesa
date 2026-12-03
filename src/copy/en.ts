/**
 * Every sentence MESA says lives here.
 *
 * Voice rule: sure about the dish, honest about itself, never talking down to you.
 * Words with one meaning only:
 *   pick       = one visit's recommendation (N°1, N°2 and N°3 together)
 *   scan       = pointing the camera at a menu
 *   food rules = what you don't eat
 *   lamp       = MESA itself
 */
export const copy = {
  brand: 'MESA',
  byline: 'by Numina Labs',

  welcome: {
    title: 'Too busy having a good time to read the menu?',
    sub: 'Good. That’s my job.',
    cta: 'Let’s go',
  },

  pulse: {
    start: 'Let’s get to know you. Quickly.',
    afterSwipes: 'Good. I can work with that.',
    done: 'Got it.',
  },

  swipes: {
    step: '1 of 3',
    title: 'Quick. Yes or no?',
    sub: 'Don’t think. Just answer.',
    cardLabel: 'Would you order',
    yes: 'Yes',
    no: 'Nope',
    skip: 'Never tried it',
  },

  rules: {
    step: '2 of 3',
    editStep: 'Your food rules',
    title: 'Any food rules?',
    sub: 'Tap all that apply. Or none, you legend.',
    note: 'I filter on what the menu says. For allergies I can only guess, so always ask your waiter.',
    next: 'Next',
    save: 'Save',
    options: [
      'Vegetarian',
      'Vegan',
      'Halal',
      'No pork',
      'No beef',
      'No fish',
      'No shellfish',
      'No alcohol',
      'Gluten-free',
      'Dairy-free',
    ],
  },

  anythingElse: {
    step: '3 of 3',
    title: 'Anything else I should know?',
    sub: 'Be as picky as you like. I can take it.',
    label: 'In your own words',
    placeholder: 'No raw fish, cooked is fine. And coriander is the enemy.',
    cta: 'That’s everything',
    skip: 'Nothing, I’m easy',
  },

  remember: {
    title: 'Want me to remember that?',
    sub: 'Log in and I’ll know your taste on any phone.',
    apple: 'Continue with Apple',
    google: 'Continue with Google',
    email: 'Use email',
    later: 'Not now',
    note: 'Skipping is fine. You only need an account to subscribe.',
    unavailable: 'Accounts aren’t switched on in this build yet.',
  },

  name: {
    title: 'What do I call you?',
    sub: 'And a handle, so the people you eat with can find you.',
    first: 'First name',
    firstPlaceholder: 'Sam',
    handle: 'Handle',
    handlePlaceholder: '@sam.eats',
    cta: 'That’s me',
    note: 'You can change both later.',
    back: 'Back',
  },

  home: {
    greeting: { morning: 'Morning.', afternoon: 'Afternoon.', evening: 'Evening.' },
    title: 'Where are we eating?',
    sub: 'Point me at the menu and tap the lamp. You keep talking.',
    pages: (n: number) => (n === 1 ? '1 page' : `${n} pages`),
    morePages: 'More pages? Tap the lamp again.',
    pagesFull: 'That\u2019s plenty of pages.',
    readIt: 'Read it',
    startOver: 'Start over',
    freePicks: (n: number) => (n === 1 ? '1 free pick' : `${n} free picks`),
    unlimited: 'Unlimited',
    packLeft: (n: number) => (n === 1 ? '1 pick left' : `${n} picks left`),
    pickPhoto: 'Use photos',
    known: 'Been here before?',
    again: 'Pick again',
    lastTime: (dish: string) => `Last time you had the ${dish}. Again, or shall we be brave?`,
    cameraOff: 'I can’t see without the camera.',
    cameraAllow: 'Allow camera',
    cameraSettings: 'Open settings',
    scanLabel: 'Scan the menu',
  },

  reading: {
    titleScan: 'Reading the menu.',
    titleKnown: 'Picking for you.',
    lines: ['Reading the starters.', 'Judging the wine list.', 'Got it.'],
    first: 'You’re the first to scan this place, so this lamp is yours on the map.',
    failTitle: 'I couldn’t read that.',
    failSub: 'Try again with the whole menu in view and a bit more light.',
    retry: 'Try again',
    emptyTitle: 'That didn’t look like a menu.',
  },

  reveal: {
    close: 'Close',
    scrollHint: 'Swipe up for N°2 and N°3',
    share: 'Show the table',
    menu: 'Whole menu',
    chooseThis: 'I’m having this one',
    chosen: 'Good choice',
    allergens: 'I’m guessing on allergens. Ask your waiter.',
    mayContain: (what: string) => `May contain ${what}. Ask your waiter.`,
    nothingTitle: 'Nothing fits',
    nothingLine:
      'With everything you ruled out, this menu has nothing for you. Ask the waiter what the kitchen can do.',
    shareMessage: (dish: string, place: string) => `MESA picked the ${dish} for me at ${place}.`,
    shareMessageNoPlace: (dish: string) => `MESA picked the ${dish} for me.`,
  },

  menu: {
    back: 'Back to my picks',
    title: 'The whole menu.',
    note: 'The red lines are my picks for you, darkest first. Filters go by what the menu says, so check with your waiter.',
    pickLabel: (n: number) => `My number ${n} pick`,
    filters: { all: 'All', veggie: 'Veggie', light: 'Light', spicy: 'Spicy' },
    empty: 'Nothing on this menu matches that filter.',
  },

  you: {
    title: 'You',
    guest: 'Guest',
    lampLabel: 'Your lamp',
    lampLevels: [
      'Just lit. It grows the better I know you.',
      'Finding its glow. It grows the better I know you.',
      'Warm, and getting brighter. It grows the better I know you.',
      'Bright. I know you well by now.',
      'Glowing. I know you better than the waiter does.',
    ],
    tasteLabel: 'Your taste',
    scoreNone: 'No verdicts yet. Tell me how I did after your next meal.',
    score: (right: number, total: number) =>
      right === total
        ? `${right} out of ${total} so far. Don’t jinx it.`
        : `${right} out of ${total} so far. I’m working on the ${total - right === 1 ? 'other one' : 'rest'}.`,
    stats: { visited: 'places visited', first: 'first to scan', wildcards: 'wildcards tried' },
    statsToggle: 'What do these mean?',
    statsHelp: {
      visited: ['Places visited.', 'Every restaurant where I picked for you. Each one lights up as a lamp on your map.'],
      first: ['First to scan.', 'Places where you were the first person to add the menu.'],
      wildcards: ['Wildcards tried.', 'Times you ordered my N°3, the one outside your usual.'],
    },
    feedback: {
      title: 'So, was I right?',
      about: (dish: string, place: string) => `The ${dish} at ${place}.`,
      aboutNoPlace: (dish: string) => `The ${dish}.`,
      yes: 'Nailed it',
      no: 'Not quite',
      whyTitle: 'Ouch. What was off?',
      whys: ['Too heavy', 'Too plain', 'Too spicy', 'Not what I expected', 'The place, not the pick'],
      thanksYes: 'Knew it.',
      thanksNo: 'Noted. Won’t happen twice.',
    },
    past: 'Past picks',
    pastEmpty: 'Nothing yet. Your first pick will show up here.',
    palateLabel: 'Your palate',
    palateTitle: 'Teach me more, one cuisine at a time.',
    palateSub: 'Build your ideal plate and tell me what you’d send back. Coming soon.',
    cuisines: ['Italian', 'Japanese', 'Mexican', 'Indian', 'Thai', 'Surinamese', 'Middle Eastern', 'French'],
    redoTaste: 'Redo my taste',
    editRules: 'Edit my food rules',
    addName: 'Add my name and handle',
    logIn: 'Log in to keep all this',
    settings: 'Settings',
  },

  /** What people see while a feature is switched off. */
  soon: {
    map: {
      title: 'Your map is dark.',
      sub: 'I\u2019m wiring up the lights. Soon every place I pick for you will glow here, so you can find it again.',
    },
    friends: {
      title: 'Dinner\u2019s better together.',
      sub: 'I\u2019m setting more places at the table. Friends, shared picks and splitting two dishes between you are on their way.',
    },
    toTry: {
      title: '\u201cWe should try this next.\u201d',
      sub: 'I\u2019m building a list for all the places you keep meaning to go. Stay tuned.',
    },
    whereWhat: {
      title: 'Where, and what?',
      sub: 'Soon you\u2019ll swipe real dishes from places nearby, and I\u2019ll tell you where to go and what to order.',
    },
    table: { title: 'One table, everyone\u2019s picks.', sub: 'Shared tables are being laid. Not long now.' },
    palate: { title: 'Teach me more.', sub: 'Deeper taste tests, one cuisine at a time, are in the kitchen.' },
    wrapped: { title: 'Your year at the table.', sub: 'I\u2019m keeping notes. You\u2019ll see them in December.' },
    invite: { title: 'Bring a friend.', sub: 'Soon you\u2019ll both get a free pick when they join.' },
    label: 'In the works',
  },
  beta: {
    badge: 'Beta',
    title: 'You\u2019re early.',
    sub: 'This part of MESA is still being built, and you get to see it first. It will appear right here.',
  },
  tabs: { you: 'You', map: 'Map', friends: 'Friends', toTry: 'To try' },

  paywall: {
    close: 'Not now',
    left: 'picks left',
    title: 'That was your last free one.',
    sub: 'I’d love to stay. I just can’t work for free.',
    year: 'Every dinner, all year',
    yearPerMonth: (price: string) => `${price} a month`,
    month: 'Every dinner, monthly',
    pack: 'Just 3 more picks',
    lampSub: 'dinners',
    lampPack: 'more picks',
    choose: 'Choose a plan',
    cta: 'Keep me at the table',
    guestCta: 'Log in to subscribe',
    student: (price: string) => `Student? ${price} a year`,
    studentSoon: 'Student pricing opens soon. You’ll verify with your student email.',
    restore: 'Restore purchases',
    restored: 'Welcome back.',
    nothingToRestore: 'Nothing to restore on this account.',
    legal: 'Subscriptions renew until you cancel in your App Store settings.',
    terms: 'Terms',
    privacy: 'Privacy',
    unavailable: 'Payments aren’t switched on in this build yet.',
    failed: 'That didn’t go through. You haven’t been charged.',
  },

  settings: {
    title: 'Settings',
    back: 'Back',
    account: 'Account',
    guest: 'You’re a guest on this phone.',
    signedIn: (how: string) => `Signed in with ${how}.`,
    logIn: 'Log in',
    logOut: 'Log out',
    plan: 'Plan',
    planNone: 'Free picks',
    planPack: (n: number) => `${n} picks left`,
    planSub: 'Unlimited',
    manage: 'See plans',
    restore: 'Restore purchases',
    betaLabel: 'Beta',
    betaOn: 'Beta features are on for this phone.',
    betaPlaceholder: 'Beta code',
    betaJoin: 'Join',
    betaLeave: 'Leave the beta',
    betaWrong: 'That code doesn\u2019t open anything.',
    appearance: 'Appearance',
    appearanceOptions: { auto: 'Match my phone', day: 'Light', night: 'Dark' },
    about: 'About',
    terms: 'Terms',
    privacy: 'Privacy',
    contact: 'Contact',
    linkSoon: 'This page isn’t published yet.',
    danger: 'Start over',
    reset: 'Forget my taste',
    resetConfirm: 'This wipes your taste, food rules and history on this phone.',
    delete: 'Delete my account',
    deleteConfirm: 'This deletes your account and everything I know about you. It can’t be undone.',
    confirm: 'Yes, do it',
    cancel: 'Keep it',
    version: (v: string) => `Version ${v}`,
  },

  common: { done: 'Done', close: 'Close', back: 'Back' },
} as const;

export type Copy = typeof copy;
