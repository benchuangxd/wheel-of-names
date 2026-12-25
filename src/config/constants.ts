export const MAX_PARTICIPANTS = 500;

export const CHANNEL_REGEX = /^[A-Za-z0-9_]{3,25}$/;

export const STORAGE_KEYS = {
  PARTICIPANTS: 'participants',
  THEME: 'theme',
  APP_VERSION: 'app_version',
  WHEEL_SETTINGS: 'wheel_settings',
  WHEEL_METADATA: 'wheel_metadata',
} as const;

export const APP_VERSION = '2.0.0';

export const TWITCH_COMMANDS = {
  JOIN: 'join',
  OPEN_WHEEL: 'openwheel',
  CLOSE_WHEEL: 'closewheel',
} as const;

// Blue, green, yellow, purple
export const WHEEL_COLORS = {
  light: ['#73b4ee', '#8be8b2', '#f9e27c', '#bd85d4'],
  dark: ['#64a8e3', '#82e2a8', '#f4dc70', '#ab73c2'],
} as const;

export const DEFAULT_WHEEL_SETTINGS = {
  volume: 70,
  spinTime: 10,
  maxVisible: 100,
} as const;

export const DEFAULT_WHEEL_METADATA = {
  title: 'Twitch Wheel of Names',
  description: '',
} as const;
