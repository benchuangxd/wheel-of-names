'use client';

import type { JSX } from 'react';
import { useRef, useEffect, useCallback, useState } from 'react';
import { useTheme } from 'next-themes';
import type { Wheel as SpinWheel, WheelItem } from 'spin-wheel';
import { WHEEL_COLORS } from '@/config/constants';
import { pickWinner } from '@/lib/pick-winner';
import {
  getLabelSize,
  getRestingRotation,
  getSliceColor,
  getSpinRotation,
  POINTER_ANGLE,
} from '@/lib/wheel-geometry';

interface WheelSpinnerProps {
  /** Names to show on the wheel. */
  readonly participants: readonly string[];
  /** Everyone who can win, including names that don't fit on the wheel. */
  readonly entries: readonly string[];
  readonly onSpinStart?: () => void;
  readonly onSpinEnd: (winner: string) => void;
  readonly onSegmentChange?: () => void;
  readonly spinDuration?: number;
}

function getWheelItems(participants: readonly string[], isDark: boolean): WheelItem[] {
  const colors = isDark ? WHEEL_COLORS.dark : WHEEL_COLORS.light;
  return participants.map((name, index) => ({
    label: name.length > 15 ? name.substring(0, 12) + '...' : name,
    backgroundColor: getSliceColor(index, participants.length, colors),
  }));
}

const FONT_TIMEOUT_MS = 2000;

/** Canvas text does not redraw when a web font arrives, so wait for it, but never for long. */
async function waitForFont(fontFamily: string): Promise<void> {
  await Promise.race([
    document.fonts?.load(`20px ${fontFamily}`).catch(() => []),
    new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS)),
  ]);
}

export function WheelSpinner({
  participants: latestParticipants,
  entries,
  onSpinStart,
  onSpinEnd,
  onSegmentChange,
  spinDuration = 10,
}: WheelSpinnerProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const wheelRef = useRef<SpinWheel | null>(null);
  const { resolvedTheme } = useTheme();
  // The names on the wheel stay fixed during a spin; list changes show once it ends
  const [spinParticipants, setSpinParticipants] = useState<readonly string[] | null>(null);
  const isSpinning = spinParticipants !== null;
  // Keeps a winner that was added for a spin on the wheel until the list changes
  const [lastSpin, setLastSpin] = useState({ from: latestParticipants, names: latestParticipants });
  const restingParticipants =
    lastSpin.from === latestParticipants ? lastSpin.names : latestParticipants;
  const participants = spinParticipants ?? restingParticipants;
  const [mounted, setMounted] = useState(false);
  const winnerIndexRef = useRef<number>(0);
  const safetyTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastTickIndexRef = useRef<number>(-1);
  const isSpinningRef = useRef<boolean>(false);
  const lastTickTimeRef = useRef<number>(0);

  const isDark = resolvedTheme === 'dark';
  const hasParticipants = participants.length > 0;
  const latestRef = useRef({ participants, isDark });

  // Handle internal spin start
  const handleSpinStartInternal = useCallback((): void => {
    // This is called by the library when spin starts
  }, []);

  // Handle index change (for tick sound) - from library event
  const handleIndexChange = useCallback((): void => {
    // Library event - currently not used as we poll instead
    // onSegmentChange?.();
  }, []);

  // Poll current index and trigger ticks
  const pollCurrentIndex = useCallback((): void => {
    if (!isSpinningRef.current || !wheelRef.current || !onSegmentChange) {
      return;
    }

    const currentIndex = wheelRef.current.getCurrentIndex();
    const now = Date.now();
    const timeSinceLastTick = now - lastTickTimeRef.current;

    // Trigger tick if index changed AND minimum interval has passed (50ms to prevent overlap)
    if (currentIndex !== lastTickIndexRef.current && timeSinceLastTick >= 50) {
      lastTickIndexRef.current = currentIndex;
      lastTickTimeRef.current = now;
      onSegmentChange();
    }

    // Continue polling
    animationFrameRef.current = requestAnimationFrame(pollCurrentIndex);
  }, [onSegmentChange]);

  // Handle spin end
  const handleSpinEnd = useCallback((): void => {
    // Clear safety timeout
    if (safetyTimeoutRef.current) {
      clearTimeout(safetyTimeoutRef.current);
      safetyTimeoutRef.current = null;
    }
    // Stop polling
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    isSpinningRef.current = false;
    setSpinParticipants(null);
    const winner = participants[winnerIndexRef.current];
    if (winner) {
      onSpinEnd(winner);
    }
  }, [participants, onSpinEnd]);

  // Let the wheel call the newest handler without being rebuilt when it changes
  const handleSpinEndRef = useRef(handleSpinEnd);
  useEffect(() => {
    handleSpinEndRef.current = handleSpinEnd;
  }, [handleSpinEnd]);

  // Handle click to spin
  const handleSpin = useCallback((): void => {
    if (isSpinning || participants.length === 0 || !wheelRef.current) return;

    isSpinningRef.current = true;
    const { visible, index: winnerIndex } = pickWinner(entries, participants);
    winnerIndexRef.current = winnerIndex;
    setSpinParticipants(visible);
    setLastSpin({ from: latestParticipants, names: visible });
    onSpinStart?.();

    // Reset tick tracking
    lastTickIndexRef.current = -1;
    lastTickTimeRef.current = 0;

    // Calculate spin duration in milliseconds
    const duration = Math.max(spinDuration * 1000, 1000); // Min 1 second

    // Calculate revolutions based on duration (more time = more spins)
    // Scale: 1s = 5 revs, 10s = 15 revs, 30s = 35 revs
    // Use exponential scaling to ensure wheel keeps spinning for full duration
    const revolutions = Math.floor(5 + (spinDuration * 1.2));

    // Easing function for very fast start and dramatic slowdown
    // Use moderate power to ensure wheel spins for full duration
    // Power 3-4 for balance between fast start and filling the time
    const power = spinDuration <= 5 ? 3 : 4; // Moderate easing
    const easeOut = (t: number): number => 1 - Math.pow(1 - t, power);

    // Stop at a random point inside the winner's slice
    const wheel = wheelRef.current;
    wheel.spinTo(
      getSpinRotation(wheel.rotation, winnerIndex, participants.length, revolutions),
      duration,
      easeOut
    );

    // Start polling current index for tick sounds
    pollCurrentIndex();

    // Safety timeout: force winner announcement after duration if library doesn't trigger onRest
    if (safetyTimeoutRef.current) {
      clearTimeout(safetyTimeoutRef.current);
    }
    safetyTimeoutRef.current = setTimeout(() => {
      if (isSpinning) {
        handleSpinEnd();
      }
    }, duration + 100); // Add 100ms buffer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpinning, participants, latestParticipants, entries, onSpinStart, spinDuration, pollCurrentIndex]);

  // Update the existing wheel, so it keeps its position when names or theme change
  useEffect(() => {
    latestRef.current = { participants, isDark };
    const wheel = wheelRef.current;
    if (!wheel || participants.length === 0) return;

    wheel.itemLabelFontSizeMax = getLabelSize(participants.length);
    wheel.items = getWheelItems(participants, isDark);
  }, [participants, isDark]);

  // Initialize wheel
  useEffect(() => {
    setMounted(true);
    let cancelled = false;

    const initWheel = async (): Promise<void> => {
      if (!containerRef.current || !hasParticipants) return;

      // Dynamically import spin-wheel (it's a vanilla JS library)
      const { fontFamily } = getComputedStyle(containerRef.current);
      const [{ Wheel }] = await Promise.all([import('spin-wheel'), waitForFont(fontFamily)]);

      if (cancelled || !containerRef.current) return;

      const { participants: names, isDark: dark } = latestRef.current;

      // Create wheel props
      const props = {
        items: getWheelItems(names, dark),
        borderWidth: 0,
        lineWidth: 0,
        itemLabelFont: fontFamily,
        itemLabelFontSizeMax: getLabelSize(names.length),
        itemLabelRadius: 0.91,
        itemLabelRadiusMax: 0.26,
        itemLabelRotation: 0,
        itemLabelAlign: 'right',
        itemLabelColors: ['#ffffff'],
        itemLabelBaselineOffset: -0.07,
        rotationSpeedMax: 4000,
        rotationResistance: 0,
        radius: 1,
        pointerAngle: POINTER_ANGLE,
        rotation: getRestingRotation(0, names.length, 0.5),
        isInteractive: false,
        onRest: (): void => handleSpinEndRef.current(),
        onSpin: handleSpinStartInternal,
        onCurrentIndexChange: handleIndexChange,
      };

      // Create wheel
      wheelRef.current = new Wheel(containerRef.current, props);
    };

    initWheel();

    return (): void => {
      cancelled = true;
      wheelRef.current?.remove();
      wheelRef.current = null;
      // Cleanup safety timeout
      if (safetyTimeoutRef.current) {
        clearTimeout(safetyTimeoutRef.current);
        safetyTimeoutRef.current = null;
      }
      // Cleanup animation frame
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [mounted, hasParticipants, handleSpinStartInternal, handleIndexChange]);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center w-full max-w-[650px] aspect-square">
        <div className="animate-pulse bg-muted rounded-full w-[90%] h-[90%]" />
      </div>
    );
  }

  return (
    <div
      className="relative flex items-center justify-center cursor-pointer w-full max-w-[650px] aspect-square"
      onClick={handleSpin}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSpin();
        }
      }}
      tabIndex={participants.length > 0 && !isSpinning ? 0 : -1}
      role="button"
      aria-label={isSpinning ? 'Wheel is spinning' : 'Click to spin the wheel'}
    >
      {/* Wheel container */}
      <div ref={containerRef} className="w-[92%] h-[92%] font-wheel" />

      {participants.length > 0 && (
        <>
          <div className="wheel-shading absolute inset-[4%] rounded-full pointer-events-none" />
          {/* Hub */}
          <div className="absolute inset-[40.6%] rounded-full bg-white pointer-events-none" />
        </>
      )}

      {/* Pointer - right side */}
      <div
        className="absolute right-0 sm:right-2 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
        style={{
          width: 0,
          height: 0,
          borderTop: '15px solid transparent',
          borderBottom: '15px solid transparent',
          borderRight: `25px solid ${resolvedTheme === 'dark' ? '#f59e0b' : '#f97316'}`,
          filter: 'drop-shadow(-2px 0 2px rgba(0,0,0,0.3))',
        }}
      />

      {/* Empty state */}
      {participants.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/50 rounded-full">
          <span className="text-muted-foreground">No participants</span>
        </div>
      )}
    </div>
  );
}
