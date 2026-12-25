'use client';

import { useState, useCallback, useMemo } from 'react';
import { useLocalStorage } from './use-local-storage';
import { STORAGE_KEYS, MAX_PARTICIPANTS } from '@/config/constants';
import type { AddParticipantResult, WheelStatus, UseWheelReturn } from '@/types/wheel';

export function useWheel(): UseWheelReturn {
  const [status, setStatus] = useState<WheelStatus>('closed');
  const isLoading = false;
  
  const {
    value: participants,
    setValue: setStoredParticipants,
    removeValue: clearParticipants,
  } = useLocalStorage<readonly string[]>(STORAGE_KEYS.PARTICIPANTS, []);

  const open = useCallback((): void => {
    setStatus('open');
  }, []);

  const close = useCallback((): void => {
    setStatus('closed');
  }, []);

  const reset = useCallback((): void => {
    setStatus('closed');
    clearParticipants();
  }, [clearParticipants]);

  const addParticipant = useCallback(
    (name: string): AddParticipantResult => {
      const trimmedName = name.trim();
      if (!trimmedName) return 'invalid';

      let result: AddParticipantResult = 'added';
      // setStoredParticipants runs this updater synchronously, so result is set before we return
      setStoredParticipants((prev) => {
        if (prev.includes(trimmedName)) {
          result = 'duplicate';
          return prev;
        }
        if (prev.length >= MAX_PARTICIPANTS) {
          result = 'full';
          return prev;
        }
        return [...prev, trimmedName];
      });
      return result;
    },
    [setStoredParticipants]
  );

  const removeParticipant = useCallback(
    (name: string): void => {
      setStoredParticipants((prev) => {
        const index = prev.indexOf(name);
        if (index === -1) return prev;
        return [...prev.slice(0, index), ...prev.slice(index + 1)];
      });
    },
    [setStoredParticipants]
  );

  const removeAllInstances = useCallback(
    (name: string): void => {
      setStoredParticipants((prev) => prev.filter((p) => p !== name));
    },
    [setStoredParticipants]
  );

  const setParticipants = useCallback(
    (newParticipants: readonly string[]): void => {
      // Allow freeform editing (duplicates and empty lines) for better UX
      // We limit the count but don't filter aggressively
      setStoredParticipants(newParticipants.slice(0, MAX_PARTICIPANTS));
    },
    [setStoredParticipants]
  );

  return useMemo(
    () => ({
      status,
      participants,
      isLoading,
      open,
      close,
      reset,
      addParticipant,
      removeParticipant,
      removeAllInstances,
      setParticipants,
    }),
    [
      status,
      participants,
      isLoading,
      open,
      close,
      reset,
      addParticipant,
      removeParticipant,
      removeAllInstances,
      setParticipants,
    ]
  );
}
