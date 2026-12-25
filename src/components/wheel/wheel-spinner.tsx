'use client';

import type { JSX } from 'react';
import { useRef, useEffect, useCallback, useState } from 'react';
import { useTheme } from 'next-themes';
import type { Wheel as SpinWheel } from 'spin-wheel';
import { WHEEL_COLORS } from '@/config/constants';
import {
  getLabelSize,
  getRestingRotation,
  getSliceColor,
  getSpinRotation,
  POINTER_ANGLE,
} from '@/lib/wheel-geometry';

interface WheelSpinnerProps {
  readonly participants: readonly string[];
  readonly onSpinStart?: () => void;
  readonly onSpinEnd: (winner: string) => void;
  readonly onSegmentChange?: () => void;
  readonly spinDuration?: number;
}

function getWheelColors(isDark: boolean): readonly string[] {
  return isDark ? WHEEL_COLORS.dark : WHEEL_COLORS.light;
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
  const participants = spinParticipants ?? latestParticipants;
  const [mounted, setMounted] = useState(false);
  const winnerIndexRef = useRef<number>(0);
  const safetyTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastTickIndexRef = useRef<number>(-1);
  const isSpinningRef = useRef<boolean>(false);
  const lastTickTimeRef = useRef<number>(0);

  const isDark = resolvedTheme === 'dark';
  const isDarkRef = useRef(isDark);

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
    setSpinParticipants(participants);
    onSpinStart?.();

    // Reset tick tracking
    lastTickIndexRef.current = -1;
    lastTickTimeRef.current = 0;

    // Select random winner
    const winnerIndex = Math.floor(Math.random() * participants.length);
    winnerIndexRef.current = winnerIndex;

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
  }, [isSpinning, participants, onSpinStart, spinDuration, pollCurrentIndex]);

  // Recolor the existing wheel on theme change, so a spin in progress keeps going
  useEffect(() => {
    isDarkRef.current = isDark;
    const wheel = wheelRef.current;
    if (!wheel) return;

    const colors = getWheelColors(isDark);
    wheel.items.forEach((item, index) => {
      item.backgroundColor = getSliceColor(index, wheel.items.length, colors);
    });
  }, [isDark]);

  // Initialize wheel
  useEffect(() => {
    setMounted(true);
    let cancelled = false;

    const initWheel = async (): Promise<void> => {
      if (!containerRef.current || participants.length === 0) return;

      // Dynamically import spin-wheel (it's a vanilla JS library)
      const { fontFamily } = getComputedStyle(containerRef.current);
      const [{ Wheel }] = await Promise.all([import('spin-wheel'), waitForFont(fontFamily)]);

      if (cancelled || !containerRef.current) return;

      const colors = getWheelColors(isDarkRef.current);

      // Create items for the wheel
      const items = participants.map((name, index) => ({
        label: name.length > 15 ? name.substring(0, 12) + '...' : name,
        backgroundColor: getSliceColor(index, participants.length, colors),
      }));

      // Create wheel props
      const props = {
        items,
        borderWidth: 0,
        lineWidth: 0,
        itemLabelFont: fontFamily,
        itemLabelFontSizeMax: getLabelSize(participants.length),
        itemLabelRadius: 0.91,
        itemLabelRadiusMax: 0.26,
        itemLabelRotation: 0,
        itemLabelAlign: 'right',
        itemLabelColors: ['#111111'],
        itemLabelBaselineOffset: -0.07,
        rotationSpeedMax: 4000,
        rotationResistance: 0,
        radius: 1,
        pointerAngle: POINTER_ANGLE,
        rotation: getRestingRotation(0, participants.length, 0.5),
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
  }, [participants, handleSpinStartInternal, handleIndexChange]);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center w-full h-full max-w-full max-h-full aspect-square" style={{ maxWidth: 'min(650px, 100%)', maxHeight: 'min(650px, 100%)' }}>
        <div className="animate-pulse bg-muted rounded-full w-[90%] h-[90%]" />
      </div>
    );
  }

  return (
    <div
      className="relative flex items-center justify-center cursor-pointer w-full h-full max-w-full max-h-full aspect-square"
      style={{ maxWidth: 'min(650px, 100%)', maxHeight: 'min(650px, 100%)' }}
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

      {/* Pointer */}
      <svg
        viewBox="0 0 64 56"
        aria-hidden="true"
        className="absolute right-0 top-1/2 z-10 w-[7.8%] -translate-y-1/2 drop-shadow-md pointer-events-none"
      >
        <defs>
          <linearGradient id="pointer-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a8e8ff" />
            <stop offset="1" stopColor="#4f9dd6" />
          </linearGradient>
          <linearGradient id="pointer-bottom" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4e94cb" />
            <stop offset="1" stopColor="#214f84" />
          </linearGradient>
        </defs>
        <path d="M2 28 60 4Q54 16 53 28Z" fill="url(#pointer-top)" />
        <path d="M2 28H53Q54 40 60 52Z" fill="url(#pointer-bottom)" />
        <path d="M5 27 59 5.5 57 10.5 12 27Z" fill="#d8f9ff" opacity="0.8" />
      </svg>

      {/* Empty state */}
      {participants.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/50 rounded-full">
          <span className="text-muted-foreground">No participants</span>
        </div>
      )}
    </div>
  );
}
