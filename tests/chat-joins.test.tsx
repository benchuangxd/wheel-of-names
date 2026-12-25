import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import { MAX_PARTICIPANTS, STORAGE_KEYS } from '@/config/constants';

const VIEWER = { broadcaster: false, mod: false, subscriber: false, vip: false };
const BROADCASTER = { ...VIEWER, broadcaster: true };

type OnCommand = (user: string, command: string, message: string, flags: typeof VIEWER) => void;

const comfy = {
  Init: mock((_channel: string): void => {}),
  Disconnect: mock((): void => {}),
  onCommand: ((): void => {}) as OnCommand,
};
const toast = {
  success: mock((_message: string): void => {}),
  error: mock((_message: string): void => {}),
  info: mock((_message: string): void => {}),
};

mock.module('comfy.js', () => ({ default: comfy }));
mock.module('sonner', () => ({ toast }));
mock.module('spin-wheel', () => ({ Wheel: class {} }));

const { act, cleanup, render } = await import('@testing-library/react');
const { WheelContainer } = await import('@/components/wheel/wheel-container');

const settle = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

async function openWheel(): Promise<void> {
  render(<WheelContainer channel="streamer" />);
  await settle();
  await act(async () => comfy.onCommand('streamer', 'openwheel', '', BROADCASTER));
}

const join = (user: string): void => comfy.onCommand(user, 'join', '', VIEWER);

const storedParticipants = (): string[] =>
  JSON.parse(localStorage.getItem(STORAGE_KEYS.PARTICIPANTS) ?? '[]') as string[];

beforeEach(() => {
  localStorage.clear();
  mock.clearAllMocks();
});

afterEach(cleanup);

test('keeps one chat connection while viewers join', async () => {
  await openWheel();
  for (const user of ['a', 'b', 'c']) {
    await act(async () => join(user));
  }

  expect(storedParticipants()).toEqual(['a', 'b', 'c']);
  expect(comfy.Init).toHaveBeenCalledTimes(1);
  expect(comfy.Disconnect).not.toHaveBeenCalled();
});

test('reconnects when the channel changes', async () => {
  const view = render(<WheelContainer channel="first" />);
  await settle();
  view.rerender(<WheelContainer channel="second" />);
  await settle();

  expect(comfy.Init.mock.calls).toEqual([['first'], ['second']]);
  expect(comfy.Disconnect).toHaveBeenCalledTimes(1);
});

test('opens only one connection under StrictMode', async () => {
  render(
    <StrictMode>
      <WheelContainer channel="streamer" />
    </StrictMode>
  );
  await settle();

  expect(comfy.Init).toHaveBeenCalledTimes(1);
});

test('keeps every viewer who joins in the same update', async () => {
  await openWheel();
  await act(async () => ['a', 'b', 'c'].forEach(join));

  expect(storedParticipants()).toEqual(['a', 'b', 'c']);
  expect(toast.success).toHaveBeenCalledTimes(3);
});

test('does not announce a repeat join', async () => {
  await openWheel();
  await act(async () => join('a'));
  await act(async () => join('a'));

  expect(storedParticipants()).toEqual(['a']);
  expect(toast.success).toHaveBeenCalledTimes(1);
});

test('says the wheel is full instead of announcing a join', async () => {
  const full = Array.from({ length: MAX_PARTICIPANTS }, (_, i) => `viewer${i}`);
  localStorage.setItem(STORAGE_KEYS.PARTICIPANTS, JSON.stringify(full));
  await openWheel();
  await act(async () => join('late'));

  expect(storedParticipants()).toEqual(full);
  expect(toast.success).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalledTimes(1);
});
