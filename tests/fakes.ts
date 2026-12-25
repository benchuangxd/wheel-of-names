import { mock } from 'bun:test';

export const VIEWER = { broadcaster: false, mod: false, subscriber: false, vip: false };
export const BROADCASTER = { ...VIEWER, broadcaster: true };

type OnCommand = (user: string, command: string, message: string, flags: typeof VIEWER) => void;

export const comfy = {
  Init: mock((_channel: string): void => {}),
  Disconnect: mock((): void => {}),
  onCommand: ((): void => {}) as OnCommand,
};

export const toast = {
  success: mock((_message: string): void => {}),
  error: mock((_message: string): void => {}),
  info: mock((_message: string): void => {}),
};

interface FakeWheelProps {
  readonly items: { label: string; backgroundColor: string }[];
  readonly rotation: number;
  readonly onRest: () => void;
}

export class FakeWheel {
  static all: FakeWheel[] = [];
  items: FakeWheelProps['items'];
  onRest: () => void;
  rotation: number;
  spinTo = mock((_rotation: number): void => {});
  remove = mock((): void => {});

  constructor(_container: HTMLElement, props: FakeWheelProps) {
    this.items = props.items;
    this.rotation = props.rotation;
    this.onRest = props.onRest;
    FakeWheel.all.push(this);
  }

  getCurrentIndex(): number {
    return 0;
  }
}

export const theme = { current: 'light' };

mock.module('comfy.js', () => ({ default: comfy }));
mock.module('sonner', () => ({ toast }));
mock.module('spin-wheel', () => ({ Wheel: FakeWheel }));
mock.module('next-themes', () => ({
  useTheme: () => ({ theme: theme.current, resolvedTheme: theme.current, setTheme: () => {} }),
}));
