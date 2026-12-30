import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

export type LiquidCapsuleTone = 'neutral' | 'gold' | 'income' | 'expense' | 'warning';

export interface LiquidCapsuleItem {
  id: string;
  label: string;
  tone?: LiquidCapsuleTone;
  badge?: React.ReactNode;
  ariaLabel?: string;
}

interface SpringState {
  start: number;
  end: number;
  vStart: number;
  vEnd: number;
  crossPos: number;
  crossSize: number;
  targetStart: number;
  targetEnd: number;
  initialized: boolean;
}

// Critically damped / slightly overdamped springs (zeta ~ 1.07)
// Guarantees zero overshoot / zero bounce while letting the leading edge glide ahead.
const K_LEAD = 460;
const C_LEAD = 46; // 2 * sqrt(460) = 42.89
const K_TRAIL = 165;
const C_TRAIL = 27.5; // 2 * sqrt(165) = 25.69

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface UseLiquidCapsuleOptions {
  activeId: string;
  orientation?: 'horizontal' | 'vertical';
  /** Scroll container ref when items can overflow horizontally. */
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Dual-edge fluid spring capsule controller.
 * - Leading edge slides first, trailing edge catches up smoothly.
 * - Zero bounce/overshoot (overdamped spring physics).
 * - Fully interruptible on rapid clicks mid-animation (keeps live momentum).
 * - Never moves scroll when the active item is already visible inside the scroll container.
 */
export function useLiquidGlassCapsule({
  activeId,
  orientation = 'horizontal',
  scrollContainerRef,
}: UseLiquidCapsuleOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const capsuleRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const stateRef = useRef<SpringState>({
    start: 0,
    end: 0,
    vStart: 0,
    vEnd: 0,
    crossPos: 0,
    crossSize: 0,
    targetStart: 0,
    targetEnd: 0,
    initialized: false,
  });

  const applyGeometry = useCallback(() => {
    const capsule = capsuleRef.current;
    if (!capsule) return;
    const s = stateRef.current;
    if (!s.initialized) {
      capsule.style.opacity = '0';
      return;
    }

    const size = Math.max(8, s.end - s.start);
    capsule.style.opacity = '1';
    if (orientation === 'horizontal') {
      capsule.style.transform = `translate3d(${s.start.toFixed(2)}px, ${s.crossPos.toFixed(2)}px, 0)`;
      capsule.style.width = `${size.toFixed(2)}px`;
      capsule.style.height = `${s.crossSize.toFixed(2)}px`;
    } else {
      capsule.style.transform = `translate3d(${s.crossPos.toFixed(2)}px, ${s.start.toFixed(2)}px, 0)`;
      capsule.style.height = `${size.toFixed(2)}px`;
      capsule.style.width = `${s.crossSize.toFixed(2)}px`;
    }
  }, [orientation]);

  const stepPhysics = useCallback(
    (now: number) => {
      const s = stateRef.current;
      const rawDt = lastTimeRef.current ? (now - lastTimeRef.current) / 1000 : 1 / 60;
      lastTimeRef.current = now;
      const totalDt = Math.min(Math.max(rawDt, 0.001), 0.032);
      const subSteps = totalDt > 0.014 ? 2 : 1;
      const dt = totalDt / subSteps;

      const movingForward =
        s.targetStart + s.targetEnd >= s.start + s.end;

      const kStart = movingForward ? K_TRAIL : K_LEAD;
      const cStart = movingForward ? C_TRAIL : C_LEAD;
      const kEnd = movingForward ? K_LEAD : K_TRAIL;
      const cEnd = movingForward ? C_LEAD : C_TRAIL;

      for (let i = 0; i < subSteps; i += 1) {
        const aStart = kStart * (s.targetStart - s.start) - cStart * s.vStart;
        const aEnd = kEnd * (s.targetEnd - s.end) - cEnd * s.vEnd;

        s.vStart += aStart * dt;
        s.vEnd += aEnd * dt;
        s.start += s.vStart * dt;
        s.end += s.vEnd * dt;

        // Prevent capsule inversion if interrupted aggressively in opposite direction
        if (s.end < s.start + 12) {
          const mid = (s.start + s.end) * 0.5;
          s.start = mid - 6;
          s.end = mid + 6;
        }
      }

      const settled =
        Math.abs(s.targetStart - s.start) < 0.2 &&
        Math.abs(s.targetEnd - s.end) < 0.2 &&
        Math.abs(s.vStart) < 2 &&
        Math.abs(s.vEnd) < 2;

      if (settled) {
        s.start = s.targetStart;
        s.end = s.targetEnd;
        s.vStart = 0;
        s.vEnd = 0;
        applyGeometry();
        rafRef.current = null;
        lastTimeRef.current = 0;
        return;
      }

      applyGeometry();
      rafRef.current = window.requestAnimationFrame(stepPhysics);
    },
    [applyGeometry]
  );

  const ensureScrollVisible = useCallback(
    (el: HTMLElement) => {
      if (orientation !== 'horizontal') return;
      const scroller = scrollContainerRef?.current ?? containerRef.current;
      if (!scroller) return;
      if (scroller.scrollWidth <= scroller.clientWidth + 1) return;

      const padding = 10;
      const scrollerRect = scroller.getBoundingClientRect();
      const itemRect = el.getBoundingClientRect();

      const visibleLeft = itemRect.left - scrollerRect.left;
      const visibleRight = itemRect.right - scrollerRect.left;

      // Only adjust scroll if the active item is partially or fully clipped out of view.
      if (visibleLeft < padding) {
        scroller.scrollTo({
          left: Math.max(0, scroller.scrollLeft + visibleLeft - padding),
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      } else if (visibleRight > scroller.clientWidth - padding) {
        scroller.scrollTo({
          left: scroller.scrollLeft + (visibleRight - scroller.clientWidth) + padding,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }
    },
    [orientation, scrollContainerRef]
  );

  const syncToActive = useCallback(
    (snap = false, checkScroll = false) => {
      const container = containerRef.current;
      const el = itemRefs.current.get(activeId);
      const s = stateRef.current;

      if (!container || !el) {
        s.initialized = false;
        applyGeometry();
        return;
      }

      const start = orientation === 'horizontal' ? el.offsetLeft : el.offsetTop;
      const size = orientation === 'horizontal' ? el.offsetWidth : el.offsetHeight;
      const crossPos = orientation === 'horizontal' ? el.offsetTop : el.offsetLeft;
      const crossSize = orientation === 'horizontal' ? el.offsetHeight : el.offsetWidth;

      if (size === 0 || crossSize === 0) return;

      s.crossPos = crossPos;
      s.crossSize = crossSize;
      s.targetStart = start;
      s.targetEnd = start + size;

      if (!s.initialized || snap || prefersReducedMotion()) {
        s.start = s.targetStart;
        s.end = s.targetEnd;
        s.vStart = 0;
        s.vEnd = 0;
        s.initialized = true;
        applyGeometry();
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
          lastTimeRef.current = 0;
        }
      } else if (rafRef.current === null) {
        lastTimeRef.current = 0;
        rafRef.current = window.requestAnimationFrame(stepPhysics);
      }

      if (checkScroll) {
        ensureScrollVisible(el);
      }
    },
    [activeId, orientation, applyGeometry, stepPhysics, ensureScrollVisible]
  );

  useLayoutEffect(() => {
    syncToActive(false, true);
  }, [syncToActive]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(() => {
      const isAnimating = rafRef.current !== null;
      syncToActive(!isAnimating, false);
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [syncToActive]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const registerItem = useCallback((id: string) => {
    return (node: HTMLElement | null) => {
      if (node) {
        itemRefs.current.set(id, node);
      } else {
        itemRefs.current.delete(id);
      }
    };
  }, []);

  return {
    containerRef,
    capsuleRef,
    registerItem,
  };
}

interface LiquidGlassCapsuleProps {
  items: LiquidCapsuleItem[];
  value: string;
  onChange: (id: string) => void;
  tone?: LiquidCapsuleTone;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  scrollable?: boolean;
  ariaLabel?: string;
  className?: string;
  activeTextClassName?: string;
  inactiveTextClassName?: string;
  itemClassName?: string;
}

const TONE_CLASS: Record<LiquidCapsuleTone, string> = {
  neutral: 'liquid-glass-capsule-neutral',
  gold: 'liquid-glass-capsule-gold',
  income: 'liquid-glass-capsule-income',
  expense: 'liquid-glass-capsule-expense',
  warning: 'liquid-glass-capsule-warning',
};

const ACTIVE_TEXT_BY_TONE: Record<LiquidCapsuleTone, string> = {
  neutral: 'text-white',
  gold: 'text-[#FDE047]',
  income: 'text-[#4ADE80]',
  expense: 'text-[#F87171]',
  warning: 'text-[#FCD34D]',
};

export const LiquidGlassCapsule: React.FC<LiquidGlassCapsuleProps> = ({
  items,
  value,
  onChange,
  tone = 'gold',
  size = 'md',
  fullWidth = false,
  scrollable = false,
  ariaLabel,
  className = '',
  activeTextClassName,
  inactiveTextClassName = 'text-zinc-400 hover:text-zinc-100',
  itemClassName = '',
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { containerRef, capsuleRef, registerItem } = useLiquidGlassCapsule({
    activeId: value,
    orientation: 'horizontal',
    scrollContainerRef: scrollable ? scrollRef : undefined,
  });

  const activeItem = items.find((i) => i.id === value);
  const effectiveTone = activeItem?.tone ?? tone;

  const heightCls = size === 'sm' ? 'min-h-[34px] px-3 text-xs' : 'min-h-[40px] px-3.5 text-xs';
  const radiusCls = 'rounded-full';

  const trackContent = (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative flex items-center gap-0.5 p-1 ${radiusCls} ${
        fullWidth ? 'w-full' : 'w-max min-w-full'
      }`}
    >
      {/* Dual-edge spring sliding glass capsule */}
      <div
        ref={capsuleRef}
        aria-hidden="true"
        className={`liquid-glass-capsule top-0 left-0 opacity-0 transition-[background,border-color,box-shadow] duration-200 ${TONE_CLASS[effectiveTone]}`}
      />

      {items.map((item) => {
        const active = item.id === value;
        const itemTone = item.tone ?? tone;
        const activeText = activeTextClassName ?? ACTIVE_TEXT_BY_TONE[itemTone];
        return (
          <button
            key={item.id}
            ref={registerItem(item.id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={item.ariaLabel}
            onClick={() => onChange(item.id)}
            className={`relative z-10 ${heightCls} ${radiusCls} ${
              fullWidth ? 'flex-1 justify-center' : 'shrink-0'
            } flex items-center gap-1.5 font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
              active ? activeText : inactiveTextClassName
            } ${itemClassName}`}
          >
            <span>{item.label}</span>
            {item.badge}
          </button>
        );
      })}
    </div>
  );

  if (scrollable) {
    return (
      <div className={`liquid-glass-track ${radiusCls} overflow-hidden ${className}`}>
        <div ref={scrollRef} className="overflow-x-auto no-scrollbar">
          {trackContent}
        </div>
      </div>
    );
  }

  return (
    <div className={`liquid-glass-track ${radiusCls} ${fullWidth ? 'w-full' : 'inline-flex'} ${className}`}>
      {trackContent}
    </div>
  );
};
