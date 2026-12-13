import React, { useCallback, useEffect, useRef } from 'react';
import { Check, Orbit, RotateCcw, X } from 'lucide-react';
import {
  DYNAMIC2_COLORWAYS,
  Dynamic2SceneId,
  FreefallRotation,
  StudioPageId,
  getDynamic2Colorway,
} from '../../types/studio';
import {
  setFreefallInteracting,
  setFreefallRotation,
  useFreefallRotation,
} from '../../utils/freefallStore';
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
  activeScene: Dynamic2SceneId;
  onSelectScene: (scene: StudioPageId) => void;
  onClose: () => void;
}

export const FreefallControls: React.FC<FreefallControlsProps> = React.memo(
  ({ isOpen, isLightSurface, activeScene, onSelectScene, onClose }) => {
    const rotation = useFreefallRotation();
    const activeColorway = getDynamic2Colorway(activeScene);

    const pointerCleanupRef = useRef<(() => void) | null>(null);
    const restoreFocusRafRef = useRef<number | null>(null);
    const sliderRafRef = useRef<number | null>(null);
    const pendingAxisRef = useRef<Partial<FreefallRotation> | null>(null);

    const flushPendingAxes = useCallback(() => {
      if (sliderRafRef.current !== null) {
        cancelAnimationFrame(sliderRafRef.current);
        sliderRafRef.current = null;
      }
      const pending = pendingAxisRef.current;
      if (!pending) return;
      pendingAxisRef.current = null;
      setFreefallRotation((prev) => {
        const nextX = pending.x ?? prev.x;
        const nextY = pending.y ?? prev.y;
        const nextZ = pending.z ?? prev.z;
        if (prev.x === nextX && prev.y === nextY && prev.z === nextZ) {
          return prev;
        }
        return { x: nextX, y: nextY, z: nextZ };
      });
    }, []);

    const scheduleAxisUpdate = useCallback(
      (axis: 'x' | 'y' | 'z', nextVal: number) => {
        pendingAxisRef.current = { ...(pendingAxisRef.current ?? {}), [axis]: nextVal };
        if (sliderRafRef.current === null) {
          sliderRafRef.current = requestAnimationFrame(() => {
            sliderRafRef.current = null;
            flushPendingAxes();
          });
        }
      },
      [flushPendingAxes]
    );

    useEffect(() => {
      return () => {
        pointerCleanupRef.current?.();
        pointerCleanupRef.current = null;
        if (sliderRafRef.current !== null) {
          cancelAnimationFrame(sliderRafRef.current);
          sliderRafRef.current = null;
        }
        pendingAxisRef.current = null;
        if (restoreFocusRafRef.current !== null) {
          cancelAnimationFrame(restoreFocusRafRef.current);
          restoreFocusRafRef.current = null;
        }
      };
    }, []);

    useEffect(() => {
      if (!isOpen) {
        pointerCleanupRef.current?.();
        pointerCleanupRef.current = null;
        if (sliderRafRef.current !== null) {
          cancelAnimationFrame(sliderRafRef.current);
          sliderRafRef.current = null;
        }
        pendingAxisRef.current = null;
      } else if (restoreFocusRafRef.current !== null) {
        cancelAnimationFrame(restoreFocusRafRef.current);
        restoreFocusRafRef.current = null;
      }
    }, [isOpen]);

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
      setFreefallInteracting(true);

      let active = true;
      const finish = () => {
        if (!active) return;
        active = false;
        flushPendingAxes();
        setFreefallInteracting(false);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('blur', finish);
        pointerCleanupRef.current = null;
      };

      window.addEventListener('pointerup', finish, { once: true });
      window.addEventListener('pointercancel', finish, { once: true });
      window.addEventListener('blur', finish, { once: true });
      pointerCleanupRef.current = finish;
    }, [flushPendingAxes]);

    const handleChangeX = useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        const parsed = Number(event.target.value);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(-180, Math.min(180, Math.round(parsed)));
        scheduleAxisUpdate('x', clamped === 0 ? 0 : clamped);
      },
      [scheduleAxisUpdate]
    );

    const handleChangeY = useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        const parsed = Number(event.target.value);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(-180, Math.min(180, Math.round(parsed)));
        scheduleAxisUpdate('y', clamped === 0 ? 0 : clamped);
      },
      [scheduleAxisUpdate]
    );

    const handleChangeZ = useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        const parsed = Number(event.target.value);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(-180, Math.min(180, Math.round(parsed)));
        scheduleAxisUpdate('z', clamped === 0 ? 0 : clamped);
      },
      [scheduleAxisUpdate]
    );

    const handleResetAxis = useCallback((axis: 'x' | 'y' | 'z') => {
      if (sliderRafRef.current !== null) {
        cancelAnimationFrame(sliderRafRef.current);
        sliderRafRef.current = null;
      }
      pendingAxisRef.current = null;
      setFreefallInteracting(false);
      setFreefallRotation((prev) => (prev[axis] === 0 ? prev : { ...prev, [axis]: 0 }));
    }, []);

    const handleResetAll = useCallback(() => {
      if (sliderRafRef.current !== null) {
        cancelAnimationFrame(sliderRafRef.current);
        sliderRafRef.current = null;
      }
      pendingAxisRef.current = null;
      setFreefallInteracting(false);
      setFreefallRotation({ x: 0, y: 0, z: 0 });
    }, []);

    const handleApplyPreset = useCallback((preset: FreefallRotation) => {
      if (sliderRafRef.current !== null) {
        cancelAnimationFrame(sliderRafRef.current);
        sliderRafRef.current = null;
      }
      pendingAxisRef.current = null;
      setFreefallInteracting(false);
      setFreefallRotation(preset);
    }, []);

    if (!isOpen) return null;

    const isZero = rotation.x === 0 && rotation.y === 0 && rotation.z === 0;

    // Avoid backdrop-blur over an active WebGL canvas so software WebGL never stalls
    const surfaceClasses = isLightSurface
      ? 'bg-[#f4f4f6]/96 border-black/10 text-neutral-900 shadow-[0_18px_48px_rgba(0,0,0,0.16),0_2px_10px_rgba(0,0,0,0.06)]'
      : 'bg-[#1a1a1e]/96 border-white/12 text-neutral-100 shadow-[0_22px_58px_rgba(0,0,0,0.7),0_2px_12px_rgba(0,0,0,0.4)]';

    const subtleText = isLightSurface ? 'text-neutral-600' : 'text-neutral-400';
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
    const actionBtnIdle = isLightSurface
      ? 'bg-black/[0.05] text-neutral-800 hover:bg-black/[0.1] hover:text-neutral-950'
      : 'bg-white/[0.075] text-neutral-200 hover:bg-white/[0.14] hover:text-white';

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
        aria-label="Dynamic WebGL 3D controls"
        style={
          {
            '--freefall-mobile-bottom':
              'max(calc(72px + env(safe-area-inset-bottom, 0px)), calc(var(--studio-dock-top-offset, 72px) + 10px))',
          } as React.CSSProperties
        }
        className={`m3-menu-enter fixed z-30 bottom-[var(--freefall-mobile-bottom)] inset-x-0 mx-auto w-[min(94vw,360px)] max-h-[min(55dvh,var(--studio-dock-available-above,320px))] overflow-y-auto overscroll-contain min-[1025px]:inset-x-auto min-[1025px]:mx-0 min-[1025px]:bottom-auto min-[1025px]:right-5 min-[1025px]:top-1/2 min-[1025px]:-translate-y-1/2 min-[1025px]:w-[272px] min-[1025px]:max-h-[calc(min(100dvh,var(--app-viewport-height,100dvh))-160px)] rounded-[24px] border p-3.5 select-none ${
          isLightSurface ? 'm3-scrollbar-light' : 'm3-scrollbar-dark'
        } ${surfaceClasses}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0 ${tonalBadge}`}
            >
              <Orbit className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold tracking-tight leading-tight">
                Dynamic
              </span>
              <span className={`text-[10.5px] leading-tight truncate ${subtleText}`}>
                {`${activeColorway} · Studio 3D`}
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
                isZero ? 'opacity-35 cursor-not-allowed' : iconBtn
              }`}
            >
              <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={closeAndRestoreFocus}
              aria-label="Hide 3D rotation controls"
              title="Hide controls"
              className={`relative before:content-[''] before:absolute before:-inset-1.5 inline-flex items-center justify-center w-8 h-8 rounded-full m3-spring transition-[background-color,color,transform] duration-150 active:scale-90 studio-focus-ring ${iconBtn}`}
            >
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Dynamic Colorway Selector (`Grey`, `Orange`, `Blue`) */}
        <div className={`border-t pt-2.5 pb-2.5 ${dividerClass}`}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className={`text-[10.5px] font-semibold tracking-tight ${subtleText}`}>
              Colorway
            </span>
            <span className={`text-[10px] font-medium ${subtleText}`}>
              3D Finish
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="3D smartphone colorway">
            {DYNAMIC2_COLORWAYS.map((item) => {
              const isSelected = activeColorway === item.id;
              const btnSurface = isSelected
                ? isLightSurface
                  ? 'bg-neutral-900 text-white shadow-[0_2px_8px_rgba(0,0,0,0.16)]'
                  : 'bg-white text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.42)]'
                : actionBtnIdle;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectScene(item.sceneId)}
                  aria-pressed={isSelected}
                  aria-label={`Colorway ${item.label}`}
                  className={`relative before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-0.5 inline-flex items-center justify-center gap-1.5 h-8 px-2 rounded-full text-[11px] font-semibold m3-spring transition-[background-color,color,transform,box-shadow] duration-150 active:scale-95 studio-focus-ring ${btnSurface}`}
                >
                  <span
                    style={{
                      backgroundColor: item.swatchColor,
                      boxShadow: `inset 0 0 0 1px ${item.swatchRim}`,
                    }}
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0"
                  >
                    {isSelected && (
                      <Check
                        className={`w-2.5 h-2.5 shrink-0 stroke-[3] ${
                          item.isLightSwatch ? 'text-neutral-950' : 'text-white'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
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
          <p
            className={`hidden min-[1025px]:block text-[10px] text-center mt-2 leading-tight ${subtleText}`}
          >
            Drag stage to orbit · Hold Shift for Z roll
          </p>
        </div>
      </aside>
    );
  }
);

FreefallControls.displayName = 'FreefallControls';
