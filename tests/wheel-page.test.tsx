import { afterEach, beforeEach, expect, test } from 'bun:test';
import { STORAGE_KEYS, WHEEL_COLORS } from '@/config/constants';
import { BROADCASTER, comfy, FakeWheel, theme, VIEWER } from './fakes';

const { act, cleanup, fireEvent, render, screen } = await import('@testing-library/react');
const { WheelPageWrapper } = await import('@/components/wheel/wheel-page-wrapper');

const settle = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

const page = (): React.JSX.Element => <WheelPageWrapper channel="streamer" />;

async function startSpin(): Promise<{ view: ReturnType<typeof render>; wheel: FakeWheel }> {
  localStorage.setItem(STORAGE_KEYS.PARTICIPANTS, JSON.stringify(['a', 'b']));
  const view = render(page());
  await settle();
  fireEvent.click(screen.getByLabelText('Click to spin the wheel'));
  await settle();
  const wheel = FakeWheel.all.at(-1);
  if (!wheel) throw new Error('No wheel was created');
  expect(wheel.spinTo).toHaveBeenCalledTimes(1);
  return { view, wheel };
}

async function finishSpin(wheel: FakeWheel): Promise<void> {
  await act(async () => wheel.onRest());
  await settle();
}

beforeEach(() => {
  localStorage.clear();
  FakeWheel.all = [];
  theme.current = 'light';
});

afterEach(cleanup);

test('changing theme mid-spin recolors the same wheel and still picks a winner', async () => {
  const { view, wheel } = await startSpin();
  theme.current = 'dark';
  view.rerender(page());
  await settle();

  expect(FakeWheel.all.at(-1)).toBe(wheel);
  expect(wheel.remove).not.toHaveBeenCalled();
  expect(wheel.items.map((item) => item.backgroundColor)).toEqual(WHEEL_COLORS.dark.slice(0, 2));

  await finishSpin(wheel);
  expect(screen.getByText(/We Have a Winner/)).toBeTruthy();
  expect(FakeWheel.all.at(-1)).toBe(wheel);
});

test('entries stay closed during a spin, even if the streamer types !openwheel', async () => {
  const { wheel } = await startSpin();
  await act(async () => comfy.onCommand('streamer', 'openwheel', '', BROADCASTER));
  await act(async () => comfy.onCommand('c', 'join', '', VIEWER));
  await finishSpin(wheel);
  expect(wheel.items.map((item) => item.label)).toEqual(['a', 'b']);

  await act(async () => comfy.onCommand('streamer', 'openwheel', '', BROADCASTER));
  await act(async () => comfy.onCommand('c', 'join', '', VIEWER));
  await settle();
  expect(wheel.items.map((item) => item.label)).toEqual(['a', 'b', 'c']);
});

test('removing the winner keeps the wheel where it stopped', async () => {
  const { wheel } = await startSpin();
  const stoppedAt = wheel.spinTo.mock.calls[0]?.[0] ?? 0;
  wheel.rotation = stoppedAt;
  await finishSpin(wheel);
  fireEvent.click(screen.getByText('Remove'));
  await settle();

  expect(wheel.items).toHaveLength(1);
  expect(FakeWheel.all.at(-1)).toBe(wheel);
  expect(wheel.rotation).toBe(stoppedAt);
});

test('removes the wheel when leaving the page', async () => {
  const { view } = await startSpin();
  view.unmount();

  expect(FakeWheel.all.every((wheel) => wheel.remove.mock.calls.length === 1)).toBe(true);
});

test('keeps a custom title after reload', async () => {
  const view = render(page());
  await settle();
  fireEvent.click(screen.getByLabelText('Edit wheel title and description'));
  fireEvent.change(await screen.findByLabelText('Wheel Title'), { target: { value: 'My Raffle' } });
  fireEvent.click(screen.getByText('Save'));
  await settle();
  view.unmount();

  render(page());
  await settle();
  expect(screen.getByText('My Raffle')).toBeTruthy();
});
