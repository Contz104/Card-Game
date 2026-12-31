/**
 * BIG TWO CLUB — Central Game & Platform Configuration
 * Developer: CONTZ104 | Studio: Starless Studio
 *
 * Keeps platform constants, theme tokens, navigation routes, and configurable
 * Malaysian Big Two ruleset options in a single modular config file.
 */

export const APP_META = Object.freeze({
  name: 'BIG TWO CLUB',
  shortName: 'Big Two Club',
  developer: 'CONTZ104',
  studio: 'Starless Studio',
  version: '0.1.0',
  phase: 1,
  phaseName: 'Project Foundation & Architecture',
  defaultModeId: 'malaysian-big-two',
});

export const THEME_PALETTE = Object.freeze({
  black: '#0B0B0B',
  darkBackground: '#121018',
  gold: '#D6AD55',
  mysticPurple: '#7137A8',
  darkPurple: '#241535',
  white: '#F5F2EA',
  secondaryGrey: '#85818C',
});

export const ROUTES = Object.freeze({
  HOME: 'home',
  PLAY: 'play',
  CREATE_ROOM: 'create-room',
  JOIN_ROOM: 'join-room',
  LOBBY: 'lobby',
  GAME_MODES: 'game-modes',
  GAME_TABLE: 'game-table',
  RESULTS: 'results',
  PROFILE: 'profile',
  HISTORY: 'history',
  SETTINGS: 'settings',
  HELP: 'help',
});

export const PRIMARY_NAV_ITEMS = Object.freeze([
  { id: ROUTES.HOME, label: 'Home', icon: 'home' },
  { id: ROUTES.PLAY, label: 'Play', icon: 'cards' },
  { id: ROUTES.PROFILE, label: 'Profile', icon: 'profile' },
  { id: ROUTES.HISTORY, label: 'History', icon: 'history' },
  { id: ROUTES.SETTINGS, label: 'Settings', icon: 'settings' },
]);

export const ROOM_CONSTRAINTS = Object.freeze({
  minPlayersToWait: 2,
  requiredPlayersToStart: 4,
  maxPlayers: 4,
  roomCodeLength: 6,
  roomCodeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  maxChatMessageLength: 160,
  chatCooldownMs: 1200,
});

export const ROOM_STATES = Object.freeze({
  WAITING: 'waiting',
  READY: 'ready',
  STARTING: 'starting',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CLOSED: 'closed',
});

/**
 * Default Malaysian Big Two ruleset configuration (Master GDD Sections 9–12).
 * Structured so future house-rule variations can be toggled cleanly.
 */
export const DEFAULT_BIG_TWO_RULESET = Object.freeze({
  id: 'big-two-club-default',
  name: 'BIG TWO CLUB Standard (Malaysian)',
  players: 4,
  cardsPerPlayer: 13,
  useJokers: false,
  rankOrder: Object.freeze(['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']),
  suitOrder: Object.freeze(['D', 'C', 'H', 'S']), // Diamonds < Clubs < Hearts < Spades
  openingCard: '3D',
  fiveCardHierarchy: Object.freeze([
    'straight',
    'flush',
    'full_house',
    'four_of_a_kind',
    'straight_flush',
  ]),
  comparisonPolicy: Object.freeze({
    flushCompareSuitFirst: true,
    straightTieBreakByTopCardSuit: true,
    allowPassOnLead: false,
    passesToResetTrick: 3,
  }),
});

export const FUTURE_GAME_MODE_SLOTS = Object.freeze([
  {
    id: 'future-mode-02',
    slotNumber: '02',
    name: 'Game Mode 02',
    status: 'coming_soon',
    description: 'Reserved modular expansion slot for a future card game.',
  },
  {
    id: 'future-mode-03',
    slotNumber: '03',
    name: 'Game Mode 03',
    status: 'coming_soon',
    description: 'Reserved modular expansion slot for a future card game.',
  },
  {
    id: 'future-mode-04',
    slotNumber: '04',
    name: 'Game Mode 04',
    status: 'coming_soon',
    description: 'Reserved modular expansion slot for a future card game.',
  },
  {
    id: 'future-mode-05',
    slotNumber: '05',
    name: 'Game Mode 05',
    status: 'coming_soon',
    description: 'Reserved modular expansion slot for a future card game.',
  },
]);
