'use client';

import type { JSX } from 'react';
import { useState, useCallback, useEffect } from 'react';
import { Settings } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import type { WheelSettings } from '@/types/wheel';

interface WheelSettingsDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly settings: WheelSettings;
  readonly onSettingsChange: (settings: WheelSettings) => void;
}

interface SliderMarksProps {
  readonly min: number;
  readonly max: number;
  readonly marks: readonly number[];
}

/** Numbers under a slider. The side margin is half the thumb, so each lines up with its center. */
function SliderMarks({ min, max, marks }: SliderMarksProps): JSX.Element {
  return (
    <div aria-hidden="true" className="relative mx-2 h-4 text-xs text-muted-foreground tabular-nums">
      {marks.map((mark) => (
        <span
          key={mark}
          className="absolute -translate-x-1/2"
          style={{ left: `${((mark - min) / (max - min)) * 100}%` }}
        >
          {mark}
        </span>
      ))}
    </div>
  );
}

export function WheelSettingsDialog({
  open,
  onOpenChange,
  settings,
  onSettingsChange,
}: WheelSettingsDialogProps): JSX.Element {
  // Local state for form values
  const [volume, setVolume] = useState(settings.volume);
  const [spinTime, setSpinTime] = useState(settings.spinTime);
  const [maxVisible, setMaxVisible] = useState(settings.maxVisible);

  // Reset local state when dialog opens
  useEffect(() => {
    if (open) {
      setVolume(settings.volume);
      setSpinTime(settings.spinTime);
      setMaxVisible(settings.maxVisible);
    }
  }, [open, settings]);

  const handleSave = useCallback((): void => {
    onSettingsChange({
      volume,
      spinTime,
      maxVisible,
    });
    onOpenChange(false);
  }, [volume, spinTime, maxVisible, onSettingsChange, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Customize Wheel
          </DialogTitle>
          <DialogDescription>
            Adjust wheel settings to your preference.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Volume Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="volume">Volume</Label>
              <span className="text-sm text-muted-foreground font-mono">
                {volume}%
              </span>
            </div>
            <Slider
              id="volume"
              min={0}
              max={100}
              step={1}
              value={[volume]}
              onValueChange={(value) => {
                const newValue = value[0];
                if (newValue !== undefined) {
                  setVolume(newValue);
                }
              }}
            />
            <SliderMarks min={0} max={100} marks={[0, 20, 40, 60, 80, 100]} />
          </div>

          {/* Spin Time Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="spin-time">Spin Time</Label>
              <span className="text-sm text-muted-foreground font-mono">
                {spinTime}s
              </span>
            </div>
            <Slider
              id="spin-time"
              min={1}
              max={30}
              step={1}
              value={[spinTime]}
              onValueChange={(value) => {
                const newValue = value[0];
                if (newValue !== undefined) {
                  setSpinTime(newValue);
                }
              }}
            />
            <SliderMarks min={1} max={30} marks={[1, 5, 10, 15, 20, 25, 30]} />
          </div>

          {/* Max Visible Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="max-visible">Max Visible</Label>
              <span className="text-sm text-muted-foreground font-mono">
                {maxVisible}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Every name has the same chance of winning, even if it isn&apos;t shown.
            </p>
            <Slider
              id="max-visible"
              min={1}
              max={200}
              step={1}
              value={[maxVisible]}
              onValueChange={(value) => {
                const newValue = value[0];
                if (newValue !== undefined) {
                  setMaxVisible(newValue);
                }
              }}
            />
            <SliderMarks min={1} max={200} marks={[1, 50, 100, 150, 200]} />
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSave} className="w-full sm:w-auto">
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
