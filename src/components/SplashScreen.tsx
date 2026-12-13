import React, { useCallback, useEffect, useRef, useState } from 'react';

interface SplashScreenProps {
  hidden?: boolean;
}

type SplashPhase = 'visible' | 'fading' | 'done';

const SPLASH_HOLD_MS = 520;
const SPLASH_FADE_MS = 280;
const SPLASH_FADE_FALLBACK_MS = SPLASH_FADE_MS + 80;
const MAX_NOISE_DISPLACEMENT = 24;

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ hidden = false }) => {
  const [phase, setPhase] = useState<SplashPhase>(() =>
    prefersReducedMotion() ? 'done' : 'visible'
  );
  const displacementRef = useRef<SVGFEDisplacementMapElement | null>(null);

  useEffect(() => {
    if (phase === 'done') return;

    if (hidden || prefersReducedMotion()) {
      setPhase('done');
      return;
    }

    let mediaQuery: MediaQueryList | null = null;
    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setPhase('done');
      }
    };

    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (typeof mediaQuery.addEventListener === 'function') {
          mediaQuery.addEventListener('change', handleReducedMotionChange);
        }
      }
    } catch {
      mediaQuery = null;
    }

    let timerId: number | null = null;
    let rafId: number | null = null;

    if (phase === 'visible') {
      timerId = window.setTimeout(() => {
        setPhase('fading');
      }, SPLASH_HOLD_MS);
    } else if (phase === 'fading') {
      const startTime = performance.now();

      const stepNoise = (now: number) => {
        const progress = Math.min(1, (now - startTime) / SPLASH_FADE_MS);
        const eased = progress * progress;
        displacementRef.current?.setAttribute(
          'scale',
          (eased * MAX_NOISE_DISPLACEMENT).toFixed(2)
        );
        if (progress < 1) {
          rafId = window.requestAnimationFrame(stepNoise);
        } else {
          rafId = null;
        }
      };

      rafId = window.requestAnimationFrame(stepNoise);

      timerId = window.setTimeout(() => {
        setPhase('done');
      }, SPLASH_FADE_FALLBACK_MS);
    }

    return () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', handleReducedMotionChange);
      }
    };
  }, [phase, hidden]);

  const handleTransitionEnd = useCallback(
    (event: React.TransitionEvent<HTMLDivElement>) => {
      if (
        phase === 'fading' &&
        event.target === event.currentTarget &&
        event.propertyName === 'opacity'
      ) {
        setPhase('done');
      }
    },
    [phase]
  );

  if (hidden || phase === 'done') {
    return null;
  }

  const isFading = phase === 'fading';

  return (
    <div
      aria-hidden="true"
      onTransitionEnd={handleTransitionEnd}
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden overflow-x-clip bg-white px-6 select-none transition-opacity duration-[280ms] ease-out will-change-[opacity] ${
        isFading ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
    >
      {/* Hidden SVG filter definitions for crisp monochrome noise dissolve */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none absolute"
      >
        <defs>
          <filter
            id="studio-splash-dissolve-filter"
            x="-12%"
            y="-20%"
            width="124%"
            height="140%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.72"
              numOctaves="2"
              seed="11"
              result="noise"
            />
            <feDisplacementMap
              ref={displacementRef}
              in="SourceGraphic"
              in2="noise"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <filter id="studio-splash-grain-surface" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="2"
              stitchTiles="stitch"
              seed="4"
            />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="discrete" tableValues="0 0.25 0.65 1" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      {/* Monochrome static noise layer that blooms briefly during the dissolve */}
      {isFading && (
        <svg
          aria-hidden="true"
          focusable="false"
          shapeRendering="optimizeSpeed"
          className="studio-splash-noise-dissolve pointer-events-none absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)] mix-blend-multiply will-change-[opacity,transform]"
        >
          <rect width="100%" height="100%" filter="url(#studio-splash-grain-surface)" />
        </svg>
      )}

      <p
        className={`studio-splash-title relative z-10 m-0 max-w-full text-center text-[clamp(1.625rem,5vw,3.5rem)] leading-[1.12] tracking-[-0.02em] text-black break-words transition-[transform,opacity] duration-[280ms] ease-out will-change-transform ${
          isFading
            ? 'studio-splash-title-dissolve opacity-0 scale-[1.02]'
            : 'opacity-100 scale-100'
        }`}
      >
        Kiosk Mockup Generator
      </p>
    </div>
  );
};
