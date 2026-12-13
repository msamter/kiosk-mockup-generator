import React, { useCallback, useEffect, useRef } from 'react';
import { Rotate3d, RotateCcw, X } from 'lucide-react';
import { FreefallRotation, FreefallSceneId } from '../../types/studio';
import { StudioRangeSlider } from './StudioRangeSlider';

interface FreefallPreset {
  readonly id: string;
  readonly label: string;
  readonly rotation: FreefallRotation;
}

const FREEFALL_PRESET_ROWS: readonly (readonly FreefallPreset[])[] = [
  [
    { id: 'flat', label: 'Flat', rotation: { x: 0, y: 0, z: 0 } },
    { id: 'hero', label: 'Hero', rotation: { x: 14, y: -26, z: -6 } },
    { id: 'float', label: 'Float', rotation: { x: 24, y: -28, z: 18 } },
    { id: 'iso', label: 'Iso', rotation: { x: 38, y: -34, z: 26 } },
    { id: 'back', label: 'Back', rotation: { x: 8, y: 154, z: 4 } },
  ],
  [
    { id: 'tilt', label: 'Tilt', rotation: { x: 14, y: 26, z: 6 } },
    { id: 'low', label: 'Low', rotation: { x: -24, y: -22, z: 8 } },
    { id: 'lay', label: 'Lay', rotation: { x: 56, y: 0, z: -26 } },
    { id: 'edge', label: 'Edge', rotation: { x: 8, y: -64, z: -4 } },
    { id: 'drift', label: 'Drift', rotation: { x: 30, y: 32, z: -22 } },
  ],
];

interface FreefallControlsProps {
  isOpen: boolean;
  isLightSurface: boolean;
  activeScene: FreefallSceneId;
  rotation: FreefallRotation;
  onChangeRotation: React.Dispatch<React.SetStateAction<FreefallRotation>>;
  onInteractingChange: (active: boolean) => void;
  onClose: () => void;
}

export const FreefallControls: React.FC<FreefallControlsProps> = React.memo(
  ({
    isOpen,
    isLightSurface,
    activeScene,
    rotation,
    onChangeRotation,
    onInteractingChange,
    onClose,
  }) => {
    const pointerCleanupRef = useRef<(() => void) | null>(null);
    const restoreFocusRafRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        pointerCleanupRef.current?.();
        pointerCleanupRef.current = null;
        if (restoreFocusRafRef.current !== null) {
          cancelAnimationFrame(restoreFocusRafRef.current);
          restoreFocusRafRef.current = null;
        }
      };
    }, []);

    const closeAndRestoreFocus = useCallback(() => {
      onClose();
      if (restoreFocusRafRef.current !== null) {
        cancelAnimationFrame(restoreFocusRafRef.current);
      }
      restoreFocusRafRef.current = requestAnimationFrame(() => {
        restoreFocusRafRef.current = null;
        const triggers = document.querySelectorAll<HTMLButtonElement>(
          '[data-freefall-toggle-trigger="true"]'
        );
        for (const trigger of triggers) {
          if (trigger.offsetParent !== null) {
            trigger.focus();
            return;
          }
        }
      });
    }, [onClose]);

    useEffect(() => {
      if (!isOpen) return;
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeAndRestoreFocus();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, closeAndRestoreFocus]);

    const handleSliderPointerDown = useCallback(() => {
      pointerCleanupRef.current?.();
      onInteractingChange(true);

      let active = true;
      const finish = () => {
        if (!active) return;
        active = false;
        onInteractingChange(false);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('blur', finish);
        pointerCleanupRef.current = null;
      };

      window.addEventListener('pointerup', finish, { once: true });
      window.addEventListener('pointercancel', finish, { once: true });
      window.addEventListener('blur', finish, { once: true });
      pointerCleanupRef.current = finish;
    }, [onInteractingChange]);

    const handleChangeX = useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        const parsed = Number(event.target.value);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(-180, Math.min(180, Math.round(parsed)));
        const nextVal = clamped === 0 ? 0 : clamped;
        onChangeRotation((prev) => (prev.x === nextVal ? prev : { ...prev, x: nextVal }));
      },
      [onChangeRotation]
    );

    const handleChangeY = useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        const parsed = Number(event.target.value);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(-180, Math.min(180, Math.round(parsed)));
        const nextVal = clamped === 0 ? 0 : clamped;
        onChangeRotation((prev) => (prev.y === nextVal ? prev : { ...prev, y: nextVal }));
      },
      [onChangeRotation]
    );

    const handleChangeZ = useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        const parsed = Number(event.target.value);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(-180, Math.min(180, Math.round(parsed)));
        const nextVal = clamped === 0 ? 0 : clamped;
        onChangeRotation((prev) => (prev.z === nextVal ? prev : { ...prev, z: nextVal }));
      },
      [onChangeRotation]
    );

    const handleResetAxis = useCallback(
      (axis: 'x' | 'y' | 'z') => {
        onInteractingChange(false);
        onChangeRotation((prev) => (prev[axis] === 0 ? prev : { ...prev, [axis]: 0 }));
      },
      [onChangeRotation, onInteractingChange]
    );

    const handleResetAll = useCallback(() => {
      onInteractingChange(false);
      onChangeRotation({ x: 0, y: 0, z: 0 });
    }, [onChangeRotation, onInteractingChange]);

    const handleApplyPreset = useCallback(
      (preset: FreefallRotation) => {
        onInteractingChange(false);
        onChangeRotation(preset);
      },
      [onChangeRotation, onInteractingChange]
    );

    if (!isOpen) return null;

    const isZero = rotation.x === 0 && rotation.y === 0 && rotation.z === 0;

    const surfaceClasses = isLightSurface
      ? 'bg-[#f4f4f6]/92 border-black/10 text-neutral-900 shadow-[0_18px_48px_rgba(0,0,0,0.16),0_2px_10px_rgba(0,0,0,0.06)]'
      : 'bg-[#1a1a1e]/92 border-white/12 text-neutral-100 shadow-[0_22px_58px_rgba(0,0,0,0.7),0_2px_12px_rgba(0,0,0,0.4)]';

    const subtleText = isLightSurface ? 'text-neutral-500' : 'text-neutral-400';
    const dividerClass = isLightSurface ? 'border-black/8' : 'border-white/10';
    const tonalBadge = isLightSurface
      ? 'bg-black/[0.06] text-neutral-800'
      : 'bg-white/[0.09] text-neutral-100';
    const valueBtnIdle = isLightSurface
      ? 'text-neutral-800 hover:bg-black/[0.07]'
      : 'text-neutral-100 hover:bg-white/[0.11]';
    const iconBtn = isLightSurface
      ? 'text-neutral-600 hover:text-neutral-950 hover:bg-black/[0.07]'
      : 'text-neutral-300 hover:text-white hover:bg-white/[0.11]';

    const axes: Array<{
      key: 'x' | 'y' | 'z';
      label: string;
      hint: string;
      value: number;
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
    }> = [
      { key: 'x', label: 'X', hint: 'Pitch', value: rotation.x, onChange: handleChangeX },
      { key: 'y', label: 'Y', hint: 'Yaw', value: rotation.y, onChange: handleChangeY },
      { key: 'z', label: 'Z', hint: 'Roll', value: rotation.z, onChange: handleChangeZ },
    ];

    return (
      <aside
        id="studio-freefall-controls"
        aria-label="Dynamic 3D XYZ rotation controls"
        style={
          {
            '--freefall-mobile-bottom':
              'max(calc(72px + env(safe-area-inset-bottom, 0px)), calc(var(--studio-dock-top-offset, 72px) + 10px))',
          } as React.CSSProperties
        }
        className={`m3-menu-enter fixed z-30 bottom-[var(--freefall-mobile-bottom)] inset-x-0 mx-auto w-[min(94vw,360px)] lg:inset-x-auto lg:mx-0 lg:bottom-auto lg:right-5 lg:top-1/2 lg:-translate-y-1/2 lg:w-[272px] rounded-[24px] border backdrop-blur-2xl p-3.5 select-none ${surfaceClasses}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0 ${tonalBadge}`}
            >
              <Rotate3d className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold tracking-tight leading-tight">
                Dynamic 3D
              </span>
              <span className={`text-[10.5px] leading-tight truncate ${subtleText}`}>
                {activeScene === 'freefall-pixel-11-pro'
                  ? 'Google Pixel 11 Pro · XYZ'
                  : 'Apple iPhone 18 Pro · XYZ'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleResetAll}
              disabled={isZero}
              aria-label="Reset X, Y, Z rotation to 0 degrees"
              title="Reset rotation (0°, 0°, 0°)"
              className={`relative before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-1 inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-[11px] font-semibold m3-spring transition-[background-color,color,opacity,transform] duration-150 active:scale-95 studio-focus-ring ${
                isZero
                  ? 'opacity-35 cursor-not-allowed'
                  : iconBtn
              }`}
            >
              <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={closeAndRestoreFocus}
              aria-label="Hide Dynamic 3D controls"
              title="Hide controls"
              className={`relative before:content-[''] before:absolute before:-inset-1.5 inline-flex items-center justify-center w-8 h-8 rounded-full m3-spring transition-[background-color,color,transform] duration-150 active:scale-90 studio-focus-ring ${iconBtn}`}
            >
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* X / Y / Z Sliders */}
        <div className={`border-t pt-1.5 pb-1 space-y-0.5 ${dividerClass}`}>
          {axes.map((axis) => (
            <div key={axis.key} className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 w-[58px] shrink-0">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold shrink-0 ${tonalBadge}`}
                >
                  {axis.label}
                </span>
                <span className={`text-[10.5px] font-medium ${subtleText}`}>
                  {axis.hint}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <StudioRangeSlider
                  min={-180}
                  max={180}
                  step={1}
                  value={axis.value}
                  isLightSurface={isLightSurface}
                  widthClassName="w-full"
                  ariaLabel={`Rotate ${axis.label} axis (${axis.hint})`}
                  ariaValueText={`${axis.value} degrees`}
                  title={`${axis.label} axis (${axis.hint}): ${axis.value}°`}
                  onChange={axis.onChange}
                  onPointerDown={handleSliderPointerDown}
                />
              </div>

              <button
                type="button"
                onClick={() => handleResetAxis(axis.key)}
                title={`Reset ${axis.label} axis to 0°`}
                aria-label={`Reset ${axis.label} axis from ${axis.value} degrees to 0 degrees`}
                className={`relative before:content-[''] before:absolute before:-inset-y-2 before:-inset-x-0.5 font-mono-tabular tabular-nums text-[11px] font-semibold w-[48px] h-7 px-1 rounded-full text-right shrink-0 transition-colors duration-150 studio-focus-ring ${valueBtnIdle}`}
              >
                {axis.value}°
              </button>
            </div>
          ))}
        </div>

        {/* Quick Angle Presets */}
        <div className={`border-t pt-2.5 mt-1 ${dividerClass}`}>
          <div className="space-y-1.5" role="group" aria-label="Quick 3D angle presets">
            {FREEFALL_PRESET_ROWS.map((row, rowIdx) => (
              <div key={rowIdx} className="flex items-center gap-[3px]">
                {row.map((preset, idx) => {
                  const isMatch =
                    rotation.x === preset.rotation.x &&
                    rotation.y === preset.rotation.y &&
                    rotation.z === preset.rotation.z;
                  const isFirst = idx === 0;
                  const isLast = idx === row.length - 1;
                  const radius = isMatch
                    ? 'rounded-full'
                    : isFirst
                      ? 'rounded-l-full rounded-r-[7px]'
                      : isLast
                        ? 'rounded-r-full rounded-l-[7px]'
                        : 'rounded-[7px]';

                  const surface = isMatch
                    ? isLightSurface
                      ? 'bg-neutral-900 text-white shadow-[0_2px_8px_rgba(0,0,0,0.16)]'
                      : 'bg-white text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.42)]'
                    : isLightSurface
                      ? 'bg-black/[0.045] text-neutral-700 hover:bg-black/[0.095] hover:text-neutral-950'
                      : 'bg-white/[0.065] text-neutral-300 hover:bg-white/[0.13] hover:text-white';

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset.rotation)}
                      aria-pressed={isMatch}
                      title={`${preset.label} (${preset.rotation.x}°, ${preset.rotation.y}°, ${preset.rotation.z}°)`}
                      className={`relative before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-0.5 flex-1 inline-flex items-center justify-center h-8 px-1.5 text-[11px] font-semibold tracking-tight m3-spring transition-[border-radius,background-color,color,transform] duration-200 active:scale-95 studio-focus-ring ${radius} ${surface}`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <p className={`hidden lg:block text-[10px] text-center mt-2 leading-tight ${subtleText}`}>
            Drag stage to orbit · Hold Shift for Z roll
          </p>
        </div>
      </aside>
    );
  }
);

FreefallControls.displayName = 'FreefallControls';
