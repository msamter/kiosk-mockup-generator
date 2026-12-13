import React, { useCallback, useEffect, useRef } from 'react';
import { CaseSensitive, Trash2, X } from 'lucide-react';
import { CornerTextSize, CornerTextTone } from '../../types/studio';

interface CornerTextPopoverProps {
  isOpen: boolean;
  text: string;
  size: CornerTextSize;
  tone: CornerTextTone;
  isLightSurface: boolean;
  onChangeText: (nextText: string) => void;
  onChangeSize: (nextSize: CornerTextSize) => void;
  onChangeTone: (nextTone: CornerTextTone) => void;
  onClearText: () => void;
  onClose: () => void;
}

const SIZE_OPTIONS: readonly { id: CornerTextSize; label: string }[] = [
  { id: 'sm', label: 'S' },
  { id: 'md', label: 'M' },
  { id: 'lg', label: 'L' },
];

const TONE_OPTIONS: readonly { id: CornerTextTone; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'light', label: 'White' },
  { id: 'dark', label: 'Black' },
];

export const CornerTextPopover: React.FC<CornerTextPopoverProps> = React.memo(
  ({
    isOpen,
    text,
    size,
    tone,
    isLightSurface,
    onChangeText,
    onChangeSize,
    onChangeTone,
    onClearText,
    onClose,
  }) => {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const restoreFocusRafRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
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
        const primaryTrigger = document.querySelector<HTMLButtonElement>(
          '[data-corner-text-trigger="true"]'
        );
        if (primaryTrigger && primaryTrigger.offsetParent !== null) {
          primaryTrigger.focus();
          return;
        }
        const fallbackTrigger = document.querySelector<HTMLButtonElement>(
          '[data-mobile-panel-trigger="more"]'
        );
        fallbackTrigger?.focus();
      });
    }, [onClose]);

    useEffect(() => {
      if (!isOpen) return;
      const rafId = requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
      return () => cancelAnimationFrame(rafId);
    }, [isOpen]);

    useEffect(() => {
      if (!isOpen) return;

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeAndRestoreFocus();
        }
      };

      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (!target) return;
        if (panelRef.current && !panelRef.current.contains(target)) {
          const trigger = (target as Element).closest?.('[data-corner-text-trigger="true"]');
          if (!trigger) {
            onClose();
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      document.addEventListener('pointerdown', handlePointerDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('pointerdown', handlePointerDown);
      };
    }, [isOpen, closeAndRestoreFocus, onClose]);

    if (!isOpen) return null;

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      closeAndRestoreFocus();
    };

    const panelSurface = isLightSurface
      ? 'bg-[#f8f8fa]/96 border-black/12 text-neutral-950 shadow-[0_20px_56px_rgba(0,0,0,0.18),0_4px_14px_rgba(0,0,0,0.06)]'
      : 'bg-[#1c1c20]/96 border-white/14 text-neutral-100 shadow-[0_24px_64px_rgba(0,0,0,0.72),0_4px_16px_rgba(0,0,0,0.4)]';

    const inputSurface = isLightSurface
      ? 'bg-black/[0.05] border-black/12 text-neutral-950 placeholder:text-neutral-500 focus:bg-white focus:border-neutral-900/50'
      : 'bg-white/[0.06] border-white/14 text-neutral-50 placeholder:text-neutral-400 focus:bg-white/[0.1] focus:border-white/45';

    const primaryBtn = isLightSurface
      ? 'bg-neutral-900 text-white hover:bg-neutral-800 shadow-[0_2px_10px_rgba(0,0,0,0.16)]'
      : 'bg-white text-neutral-950 hover:bg-neutral-200 shadow-[0_2px_12px_rgba(0,0,0,0.42)]';

    const secondaryBtn = isLightSurface
      ? 'text-neutral-700 hover:text-neutral-950 hover:bg-black/[0.07]'
      : 'text-neutral-300 hover:text-white hover:bg-white/[0.11]';

    const subtleText = isLightSurface ? 'text-neutral-600' : 'text-neutral-400';
    const dividerBorder = isLightSurface ? 'border-black/10' : 'border-white/10';

    const segmentClass = (selected: boolean, idx: number, length: number) => {
      const radius = selected
        ? 'rounded-full'
        : idx === 0
          ? 'rounded-l-full rounded-r-[7px]'
          : idx === length - 1
            ? 'rounded-r-full rounded-l-[7px]'
            : 'rounded-[7px]';
      const surface = selected
        ? isLightSurface
          ? 'bg-neutral-900 text-white shadow-[0_2px_8px_rgba(0,0,0,0.16)]'
          : 'bg-white text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.42)]'
        : isLightSurface
          ? 'bg-black/[0.05] text-neutral-700 hover:bg-black/[0.1] hover:text-neutral-950'
          : 'bg-white/[0.07] text-neutral-300 hover:bg-white/[0.14] hover:text-white';
      return `relative before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-0.5 inline-flex items-center justify-center h-8 px-2.5 text-[11px] font-semibold tracking-tight m3-spring transition-[border-radius,background-color,color,transform] duration-200 active:scale-95 studio-focus-ring ${radius} ${surface}`;
    };

    const hasText = text.trim().length > 0;

    return (
      <div
        id="studio-corner-text-popover"
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-label="Top-left corner text"
        className={`m3-menu-enter origin-bottom absolute bottom-[calc(100%+12px)] left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-3 z-50 w-[min(92vw,360px)] max-h-[min(55dvh,var(--studio-dock-available-above,320px))] sm:max-h-[min(60dvh,var(--studio-dock-available-above,340px))] overflow-y-auto overscroll-contain rounded-[24px] border backdrop-blur-2xl p-4 ${
          isLightSurface ? 'm3-scrollbar-light' : 'm3-scrollbar-dark'
        } ${panelSurface}`}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <CaseSensitive className="w-[18px] h-[18px] shrink-0 opacity-85" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-tight truncate">
              Corner Text
            </span>
          </div>
          <button
            type="button"
            onClick={closeAndRestoreFocus}
            aria-label="Close corner text panel"
            className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 -mr-2 -my-1.5 rounded-full m3-spring transition-[background-color,transform] duration-200 active:scale-90 studio-focus-ring ${secondaryBtn}`}
          >
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              maxLength={80}
              value={text}
              onChange={(event) => onChangeText(event.target.value)}
              placeholder="App Name"
              aria-label="Top-left corner label text"
              className={`flex-1 min-w-0 min-h-[44px] h-11 px-3.5 rounded-full border text-xs transition-[background-color,border-color] duration-150 studio-focus-ring ${inputSurface}`}
            />
            <button
              type="submit"
              className={`min-h-[44px] h-11 px-4 rounded-full text-xs font-semibold shrink-0 m3-spring transition-[background-color,transform] duration-200 active:scale-95 studio-focus-ring ${primaryBtn}`}
            >
              Done
            </button>
          </div>

          <div className={`pt-2.5 border-t flex items-center justify-between gap-2 ${dividerBorder}`}>
            <div className="flex items-center gap-1.5">
              <span className={`text-[11px] font-medium ${subtleText}`}>Size</span>
              <div className="flex items-center gap-[3px]" role="group" aria-label="Corner text size">
                {SIZE_OPTIONS.map((option, idx) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChangeSize(option.id)}
                    aria-pressed={size === option.id}
                    className={segmentClass(size === option.id, idx, SIZE_OPTIONS.length)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className={`text-[11px] font-medium ${subtleText}`}>Tone</span>
              <div className="flex items-center gap-[3px]" role="group" aria-label="Corner text color">
                {TONE_OPTIONS.map((option, idx) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChangeTone(option.id)}
                    aria-pressed={tone === option.id}
                    className={segmentClass(tone === option.id, idx, TONE_OPTIONS.length)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </form>

        {hasText && (
          <div className={`mt-2.5 pt-2.5 border-t flex items-center justify-between gap-2 ${dividerBorder}`}>
            <span className={`text-[11px] truncate ${subtleText}`}>
              {tone === 'auto'
                ? 'Auto-offsets backdrop · in screenshots'
                : 'Shown in top-left corner & screenshots'}
            </span>
            <button
              type="button"
              onClick={() => {
                onClearText();
                inputRef.current?.focus();
              }}
              className={`inline-flex items-center gap-1.5 min-h-[44px] h-11 px-3 rounded-full text-[11px] font-medium shrink-0 transition-colors studio-focus-ring ${secondaryBtn}`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>
    );
  }
);

CornerTextPopover.displayName = 'CornerTextPopover';
