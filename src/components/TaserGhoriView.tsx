import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Edit2,
  Image as ImageIcon,
  RotateCcw,
  Save,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import SubpageBackButton from './SubpageBackButton';

export interface ClockCardImageSlot {
  url: string;
  offsetX: number;
  offsetY: number;
  zoom: number;
}

interface TaserGhoriViewProps {
  title: string;
  desc: string;
  isAdmin: boolean;
  homeIconUrl?: string;
  homeLabel?: string;
  magicIconUrl?: string;
  magicLabel?: string;
  onEditTitle: () => void;
  onEditDesc: () => void;
  onBackHome: () => void;
  onBackMagic: () => void;
  hideHomeButton?: boolean;
  topBannerNode?: React.ReactNode;
  topBannerOverlapPx?: number;
  savedCardImageSlots?: ClockCardImageSlot[];
  onSaveCardImageSlots?: (slots: ClockCardImageSlot[]) => void;
}

interface ClockCardSpec {
  id: string;
  hour: number;
  rank: string;
  fontRank: string;
  suit: string;
  fontSuit: string;
}

// Top 6x2 grid order: J♠, 10♠, 9♠, 8♠, 7♠, 6♠, 5♠, 4♠, 3♠, 2♠, A♠, Q♠
const TOP_GRID_CARDS: ClockCardSpec[] = [
  { id: 'c1', hour: 1, rank: 'J', fontRank: 'J', suit: '♠', fontSuit: '}' },
  { id: 'c2', hour: 2, rank: '10', fontRank: '=', suit: '♠', fontSuit: '}' },
  { id: 'c3', hour: 3, rank: '9', fontRank: '9', suit: '♠', fontSuit: '}' },
  { id: 'c4', hour: 4, rank: '8', fontRank: '8', suit: '♠', fontSuit: '}' },
  { id: 'c5', hour: 5, rank: '7', fontRank: '7', suit: '♠', fontSuit: '}' },
  { id: 'c6', hour: 6, rank: '6', fontRank: '6', suit: '♠', fontSuit: '}' },
  { id: 'c7', hour: 7, rank: '5', fontRank: '5', suit: '♠', fontSuit: '}' },
  { id: 'c8', hour: 8, rank: '4', fontRank: '4', suit: '♠', fontSuit: '}' },
  { id: 'c9', hour: 9, rank: '3', fontRank: '3', suit: '♠', fontSuit: '}' },
  { id: 'c10', hour: 10, rank: '2', fontRank: '2', suit: '♠', fontSuit: '}' },
  { id: 'c11', hour: 11, rank: 'A', fontRank: 'A', suit: '♠', fontSuit: '}' },
  { id: 'c12', hour: 12, rank: 'Q', fontRank: 'Q', suit: '♠', fontSuit: '}' }
];

// Clock arrangement starting at 12 (top) clockwise 1..11
const CLOCK_ORDER_CARDS: ClockCardSpec[] = [
  TOP_GRID_CARDS[11], // 12 -> Q♠
  TOP_GRID_CARDS[0],  // 1  -> J♠
  TOP_GRID_CARDS[1],  // 2  -> 10♠
  TOP_GRID_CARDS[2],  // 3  -> 9♠
  TOP_GRID_CARDS[3],  // 4  -> 8♠
  TOP_GRID_CARDS[4],  // 5  -> 7♠
  TOP_GRID_CARDS[5],  // 6  -> 6♠
  TOP_GRID_CARDS[6],  // 7  -> 5♠
  TOP_GRID_CARDS[7],  // 8  -> 4♠
  TOP_GRID_CARDS[8],  // 9  -> 3♠
  TOP_GRID_CARDS[9],  // 10 -> 2♠
  TOP_GRID_CARDS[10]  // 11 -> A♠
];

const BACK_CARD_IMAGE = '/assets/aistudio/bicycle-card-Back_6c13a06d.png';
const STORAGE_KEY = 'shahani_taser_ghori_slots_v1';
const SLOT_COUNT = 5;
const SLOT_LABELS = ['১ম', '২য়', '৩য়', '৪র্থ', '৫ম'];

const createEmptySlot = (): ClockCardImageSlot => ({
  url: '',
  offsetX: 0,
  offsetY: 0,
  zoom: 100
});

const normalizeFiveSlots = (input?: unknown): ClockCardImageSlot[] => {
  const arr = Array.isArray(input) ? input : [];
  return Array.from({ length: SLOT_COUNT }, (_, idx) => {
    const raw = arr[idx] as Partial<ClockCardImageSlot> | undefined;
    if (!raw || typeof raw !== 'object') return createEmptySlot();
    return {
      url: typeof raw.url === 'string' ? raw.url : '',
      offsetX: typeof raw.offsetX === 'number' && Number.isFinite(raw.offsetX) ? Math.min(100, Math.max(-100, raw.offsetX)) : 0,
      offsetY: typeof raw.offsetY === 'number' && Number.isFinite(raw.offsetY) ? Math.min(100, Math.max(-100, raw.offsetY)) : 0,
      zoom: typeof raw.zoom === 'number' && Number.isFinite(raw.zoom) ? Math.min(250, Math.max(30, raw.zoom)) : 100
    };
  });
};

function normalizeDriveImageUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch && fileMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${fileMatch[1]}`;
  }
  const idMatch = trimmed.match(/(?:drive\.google\.com|drive\.usercontent\.google\.com)\/[^\s]*[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch && idMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${idMatch[1]}`;
  }
  if (trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export default function TaserGhoriView({
  title,
  desc,
  isAdmin,
  homeIconUrl = '/assets/aistudio/Home_Logo_deea1969.png',
  homeLabel = 'হোম',
  magicIconUrl = '/assets/aistudio/Headline_Logo_41f367d1.png',
  magicLabel = 'ম্যাজিক',
  onEditTitle,
  onEditDesc,
  onBackHome,
  onBackMagic,
  hideHomeButton = false,
  topBannerNode,
  topBannerOverlapPx = 0,
  savedCardImageSlots,
  onSaveCardImageSlots
}: TaserGhoriViewProps) {
  const [flippedHours, setFlippedHours] = useState<number[]>([]);
  const [nudgingHour, setNudgingHour] = useState<number | null>(null);
  const [flashingHour, setFlashingHour] = useState<number | null>(null);
  const [minuteAngle, setMinuteAngle] = useState<number>(0);

  // Saved 5 Google Drive image slots + secret toggle active state (starts inactive until round white dot is clicked)
  const [savedSlots, setSavedSlots] = useState<ClockCardImageSlot[]>(() => {
    if (Array.isArray(savedCardImageSlots) && savedCardImageSlots.some((s) => s && s.url && s.url.trim() !== '')) {
      return normalizeFiveSlots(savedCardImageSlots);
    }
    try {
      const local = localStorage.getItem(STORAGE_KEY);
      if (local) {
        return normalizeFiveSlots(JSON.parse(local));
      }
    } catch {
      // Ignore storage errors
    }
    return normalizeFiveSlots();
  });
  const [driveImageModeActive, setDriveImageModeActive] = useState<boolean>(false);
  const [revealedImageByHour, setRevealedImageByHour] = useState<Record<number, ClockCardImageSlot>>({});
  const revealSeqRef = useRef<number>(0);

  // Picker modal state
  const [showPickerModal, setShowPickerModal] = useState<boolean>(false);
  const [draftSlots, setDraftSlots] = useState<ClockCardImageSlot[]>(() => normalizeFiveSlots());
  const [activeDraftIdx, setActiveDraftIdx] = useState<number>(0);

  const previewDragRef = useRef<{
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    width: number;
    height: number;
  } | null>(null);

  const lastTapRef = useRef<Record<number, number>>({});
  const nudgeTimeoutRef = useRef<number | null>(null);
  const flashTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!Array.isArray(savedCardImageSlots) || savedCardImageSlots.length === 0) return;
    if (showPickerModal) return;
    const hasCloudUrls = savedCardImageSlots.some((s) => s && typeof s.url === 'string' && s.url.trim() !== '');
    if (hasCloudUrls) {
      setSavedSlots(normalizeFiveSlots(savedCardImageSlots));
    }
  }, [savedCardImageSlots, showPickerModal]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = previewDragRef.current;
      if (!drag) return;
      const dxPct = ((e.clientX - drag.startX) / Math.max(drag.width, 80)) * 100;
      const dyPct = ((e.clientY - drag.startY) / Math.max(drag.height, 100)) * 100;
      const nextX = Math.round(Math.min(100, Math.max(-100, drag.origOffsetX + dxPct)));
      const nextY = Math.round(Math.min(100, Math.max(-100, drag.origOffsetY + dyPct)));
      setDraftSlots((prev) =>
        prev.map((slot, idx) =>
          idx === activeDraftIdx ? { ...slot, offsetX: nextX, offsetY: nextY } : slot
        )
      );
    };
    const onPointerUp = () => {
      previewDragRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [activeDraftIdx]);

  const rotateMinuteHandToHour = (hour: number) => {
    const target = (hour % 12) * 30;
    setMinuteAngle((prev) => {
      const normalizedPrev = ((prev % 360) + 360) % 360;
      const shortestDelta = ((target - normalizedPrev + 540) % 360) - 180;
      return prev + shortestDelta;
    });
  };

  const handleClockCardClick = (hour: number) => {
    // Rotate golden minute hand toward the clicked card on both single & double click
    rotateMinuteHandToHour(hour);

    const now = Date.now();
    const prevTap = lastTapRef.current[hour] || 0;

    if (now - prevTap <= 360) {
      // Double click / double tap -> Flash & Flip
      lastTapRef.current[hour] = 0;
      setNudgingHour(null);
      setFlashingHour(hour);
      if (flashTimeoutRef.current) window.clearTimeout(flashTimeoutRef.current);
      flashTimeoutRef.current = window.setTimeout(() => {
        setFlashingHour(null);
      }, 450);

      const isCurrentlyFlipped = flippedHours.includes(hour);
      if (isCurrentlyFlipped) {
        setFlippedHours((prev) => prev.filter((h) => h !== hour));
        setRevealedImageByHour((prev) => {
          if (!(hour in prev)) return prev;
          const next = { ...prev };
          delete next[hour];
          return next;
        });
      } else {
        setFlippedHours((prev) => [...prev, hour]);
        if (driveImageModeActive) {
          const validSlots = savedSlots.filter((s) => normalizeDriveImageUrl(s.url) !== '');
          const seqIdx = revealSeqRef.current;
          if (seqIdx < validSlots.length) {
            const chosenSlot = validSlots[seqIdx];
            revealSeqRef.current = seqIdx + 1;
            setRevealedImageByHour((prev) => ({
              ...prev,
              [hour]: { ...chosenSlot }
            }));
          }
        }
      }
    } else {
      // Single click / tap -> Gentle nudge/wiggle
      lastTapRef.current[hour] = now;
      setNudgingHour(null);
      window.requestAnimationFrame(() => {
        setNudgingHour(hour);
      });
      if (nudgeTimeoutRef.current) window.clearTimeout(nudgeTimeoutRef.current);
      nudgeTimeoutRef.current = window.setTimeout(() => {
        setNudgingHour(null);
      }, 440);
    }
  };

  const handleResetClock = () => {
    setFlippedHours([]);
    setRevealedImageByHour({});
    revealSeqRef.current = 0;
    setNudgingHour(null);
    setFlashingHour(null);
    rotateMinuteHandToHour(12);
  };

  const openPickerModal = () => {
    setDraftSlots(normalizeFiveSlots(savedSlots));
    const firstFilledIdx = savedSlots.findIndex((s) => s.url.trim() !== '');
    setActiveDraftIdx(firstFilledIdx >= 0 ? firstFilledIdx : 0);
    setShowPickerModal(true);
  };

  const updateActiveDraftSlot = (patch: Partial<ClockCardImageSlot>) => {
    setDraftSlots((prev) =>
      prev.map((slot, idx) => (idx === activeDraftIdx ? { ...slot, ...patch } : slot))
    );
  };

  const handleSavePickerModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeFiveSlots(draftSlots);
    setSavedSlots(cleaned);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    } catch {
      // Ignore storage errors
    }
    if (isAdmin && onSaveCardImageSlots) {
      onSaveCardImageSlots(cleaned);
    }
    setRevealedImageByHour({});
    revealSeqRef.current = 0;
    setShowPickerModal(false);
  };

  const activeDraft = draftSlots[activeDraftIdx] || createEmptySlot();
  const activePreviewUrl = normalizeDriveImageUrl(activeDraft.url);
  const previewCardSpec = CLOCK_ORDER_CARDS[activeDraftIdx] || TOP_GRID_CARDS[11];

  return (
    <div className="space-y-6">
      {/* Top Navigation Bar */}
      <div className="relative">
        <div className="relative z-20 w-full flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {!hideHomeButton && (
            <SubpageBackButton
              iconUrl={homeIconUrl}
              label={homeLabel}
              onClick={onBackHome}
              variant="home"
            />
          )}
          <SubpageBackButton
            iconUrl={magicIconUrl}
            label={magicLabel}
            onClick={onBackMagic}
            variant="parent"
          />
        </div>
        {topBannerNode && (
          <div
            className="relative z-10 text-center"
            style={{ marginTop: topBannerOverlapPx ? `${16 - topBannerOverlapPx}px` : '16px' }}
          >
            {topBannerNode}
          </div>
        )}
      </div>

      {/* Header Card with Admin Edit Options */}
      <div className="max-w-4xl mx-auto bg-[#13132b] border border-purple-500/40 rounded-2xl p-4 sm:p-5 shadow-[0_0_25px_rgba(120,50,255,0.15)] space-y-3">
        {isAdmin && (
          <div className="flex flex-wrap justify-end gap-1.5">
            <button
              type="button"
              onClick={onEditTitle}
              className="bg-amber-500 hover:bg-amber-400 text-black px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-all"
              title="শিরোনাম এডিট"
            >
              <Edit2 size={12} /> শিরোনাম এডিট
            </button>
            <button
              type="button"
              onClick={onEditDesc}
              className="bg-purple-600 hover:bg-purple-500 text-white px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-all"
              title="বিবরণ এডিট"
            >
              <Edit2 size={12} /> বিবরণ এডিট
            </button>
          </div>
        )}
        <div className="flex items-center gap-3 sm:gap-4">
          <img
            src="/assets/aistudio/Card_Clock_e1f093bf.png"
            alt={title || 'তাসের ঘড়ি'}
            className="w-12 h-12 sm:w-16 sm:h-16 object-contain shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
          />
          <div className="min-w-0 space-y-1">
            {title && (
              <h2 className="text-lg sm:text-2xl font-bold text-amber-300 leading-tight whitespace-pre-line">
                {title}
              </h2>
            )}
            {desc && (
              <p className="text-[11px] sm:text-xs text-purple-200/85 leading-relaxed whitespace-pre-line">
                {desc}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Choose A Card Button above the 12 cards grid */}
      <div className="max-w-4xl mx-auto flex justify-center">
        <button
          type="button"
          onClick={openPickerModal}
          className="bg-gradient-to-r from-purple-600 to-amber-500 hover:brightness-110 active:scale-95 text-black font-extrabold text-xs sm:text-sm px-4 py-2 rounded-xl inline-flex items-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.35)] cursor-pointer transition-all"
        >
          <ImageIcon size={15} /> একটি তাস পসন্দ করুন
        </button>
      </div>

      {/* Top 12 Bicycle Playing Cards Grid: 6 on Top, 6 on Bottom */}
      <div className="max-w-4xl mx-auto grid grid-cols-6 gap-1.5 min-[400px]:gap-2 sm:gap-3">
        {TOP_GRID_CARDS.map((card) => (
          <div
            key={card.id}
            aria-label={`${card.rank}${card.suit}`}
            className="w-full aspect-[5/7] bg-white rounded-md sm:rounded-xl border border-slate-200 p-0.5 min-[400px]:p-1 sm:p-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.45)] select-none"
          >
            <div className="w-full h-full rounded-[4px] sm:rounded-lg border border-slate-300/85 relative flex items-center justify-center text-neutral-950 font-card-characters">
              {/* Top-Left Corner */}
              <div className="absolute top-0.5 left-0.5 sm:top-1 sm:left-1 flex flex-col items-center gap-[1px] leading-[0.9] font-card-characters">
                <span className="text-[8px] min-[380px]:text-[10px] sm:text-sm md:text-base leading-[0.9] font-card-characters">
                  {card.fontRank}
                </span>
                <span className="text-[7px] min-[380px]:text-[8px] sm:text-xs md:text-sm leading-[0.9] font-card-characters">
                  {card.fontSuit}
                </span>
              </div>

              {/* Center Rank + Suit */}
              <div className="flex items-center justify-center gap-[1px] text-[13px] min-[380px]:text-[16px] sm:text-[26px] md:text-[32px] leading-none font-card-characters">
                <span className="font-card-characters">{card.fontRank}</span>
                <span className="font-card-characters">{card.fontSuit}</span>
              </div>

              {/* Bottom-Right Inverted Corner */}
              <div className="absolute bottom-0.5 right-0.5 sm:bottom-1 sm:right-1 flex flex-col items-center gap-[1px] leading-[0.9] rotate-180 font-card-characters">
                <span className="text-[8px] min-[380px]:text-[10px] sm:text-sm md:text-base leading-[0.9] font-card-characters">
                  {card.fontRank}
                </span>
                <span className="text-[7px] min-[380px]:text-[8px] sm:text-xs md:text-sm leading-[0.9] font-card-characters">
                  {card.fontSuit}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Circular 12-Card Clock with Golden Vintage Clock Hands */}
      <div className="max-w-2xl mx-auto pt-2 pb-4 space-y-4">
        <div className="relative w-full max-w-[540px] aspect-square mx-auto select-none">
          {/* Subtle Clock Dial Rings */}
          <div
            aria-hidden="true"
            className="absolute inset-[9.5%] rounded-full border border-purple-500/25 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-[26%] rounded-full border border-dashed border-amber-400/25 pointer-events-none"
          />

          {/* Golden Vintage Hour Hand (Fixed at 12), Rotating Minute Hand (Points to clicked card), & Center Pivot */}
          {/* 1. Hour Hand - Shorter ornate vintage golden hand, always fixed at 12 */}
          <svg
            viewBox="0 0 200 200"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
          >
            <defs>
              <linearGradient id="vintageGoldHour" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="35%" stopColor="#fde047" />
                <stop offset="70%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
              <filter id="goldHourShadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000000" floodOpacity="0.7" />
              </filter>
            </defs>
            <g filter="url(#goldHourShadow)">
              <path
                d="M100 114 C96.8 114 95.8 110.8 97.3 107.2 L98 81 C95.6 78.2 94.8 75 97 71.2 C98.5 68.5 99.4 63.5 100 57 C100.6 63.5 101.5 68.5 103 71.2 C105.2 75 104.4 78.2 102 81 L102.7 107.2 C104.2 110.8 103.2 114 100 114 Z"
                fill="url(#vintageGoldHour)"
                stroke="#451a03"
                strokeWidth="0.9"
              />
              <circle cx="100" cy="75" r="1.6" fill="#451a03" />
            </g>
          </svg>

          {/* 2. Minute Hand - Longer ornate vintage golden hand, rotates smoothly to clicked card */}
          <div
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none z-10 will-change-transform"
            style={{
              transform: `rotate(${minuteAngle}deg)`,
              transformOrigin: '50% 50%',
              transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          >
            <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="vintageGoldMinute" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="35%" stopColor="#fde047" />
                  <stop offset="72%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
                <filter id="goldMinuteShadow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000000" floodOpacity="0.7" />
                </filter>
              </defs>
              <g filter="url(#goldMinuteShadow)">
                <path
                  d="M100 118 C97.5 118 96.8 115 98 111.5 L98.6 64 C96.8 61.6 96.3 58.8 98 55.6 L100 37 L102 55.6 C103.7 58.8 103.2 61.6 101.4 64 L102 111.5 C103.2 115 102.5 118 100 118 Z"
                  fill="url(#vintageGoldMinute)"
                  stroke="#451a03"
                  strokeWidth="0.85"
                />
                <circle cx="100" cy="59" r="1.3" fill="#451a03" />
              </g>
            </svg>
          </div>

          {/* 3. Vintage Golden Center Pivot Cap (Visually unchanged) */}
          <svg
            viewBox="0 0 200 200"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
          >
            <defs>
              <radialGradient id="vintageGoldCap" cx="35%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#78350f" />
              </radialGradient>
            </defs>
            <circle
              cx="100"
              cy="100"
              r="5.6"
              fill="url(#vintageGoldCap)"
              stroke="#451a03"
              strokeWidth="1"
            />
            <circle cx="100" cy="100" r="2" fill="#fef3c7" opacity="0.95" />
          </svg>

          {/* 4. Secret Clickable Toggle Switch Over Center White Dot (No visual change to clock hands) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDriveImageModeActive((prev) => !prev);
            }}
            aria-label="কেন্দ্রীয় ডট সুইচ"
            style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
            className="absolute w-[11%] h-[11%] rounded-full bg-transparent cursor-pointer z-30 touch-manipulation focus:outline-none"
          />

          {/* 12 Circular Clock Cards */}
          {CLOCK_ORDER_CARDS.map((card) => {
            const angleRad = (((card.hour % 12) * 30 - 90) * Math.PI) / 180;
            const radiusPct = 40.5;
            const left = `${50 + radiusPct * Math.cos(angleRad)}%`;
            const top = `${50 + radiusPct * Math.sin(angleRad)}%`;
            const isFlipped = flippedHours.includes(card.hour);
            const isNudging = nudgingHour === card.hour;
            const isFlashing = flashingHour === card.hour;
            const assignedSlot = revealedImageByHour[card.hour];
            const assignedImgUrl = assignedSlot ? normalizeDriveImageUrl(assignedSlot.url) : '';

            return (
              <button
                key={`clock-${card.hour}`}
                type="button"
                onClick={() => handleClockCardClick(card.hour)}
                aria-label={`ঘড়ির ${card.hour} নম্বর তাস`}
                style={{ left, top, transform: 'translate(-50%, -50%)' }}
                className="absolute w-[13.2%] aspect-[5/7] cursor-pointer touch-manipulation focus:outline-none group z-20"
              >
                <div
                  className={`w-full h-full relative [perspective:900px] ${
                    isNudging ? 'animate-clock-nudge' : ''
                  }`}
                >
                  <div
                    className={`relative w-full h-full transition-transform duration-500 [transform-style:preserve-3d] ${
                      isFlipped ? '[transform:rotateY(180deg)]' : ''
                    }`}
                  >
                    {/* Back Side (Visible Initially) */}
                    <div className="absolute inset-0 [backface-visibility:hidden] rounded-[4px] sm:rounded-lg overflow-hidden bg-white border border-slate-200 shadow-[0_5px_14px_rgba(0,0,0,0.65)] group-hover:ring-2 group-hover:ring-amber-300/60 transition-shadow">
                      <img
                        src={BACK_CARD_IMAGE}
                        alt={`তাসের ব্যাক ${card.hour}`}
                        draggable={false}
                        className="w-full h-full object-cover pointer-events-none select-none"
                      />
                    </div>

                    {/* Front Side (Revealed on Double Click with Flash & Flip) */}
                    <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] rounded-[4px] sm:rounded-lg bg-white border border-slate-200 p-[2px] sm:p-1 shadow-[0_8px_22px_rgba(251,191,36,0.45)]">
                      <div className="w-full h-full rounded-[3px] sm:rounded-md border border-slate-300/85 relative overflow-hidden flex items-center justify-center text-neutral-950 font-card-characters bg-white">
                        {/* Background Drive Image (Exact saved position & zoom) */}
                        {assignedImgUrl && assignedSlot && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center z-0"
                          >
                            <img
                              src={assignedImgUrl}
                              alt=""
                              draggable={false}
                              className="w-full h-full object-contain select-none"
                              style={{
                                transform: `translate(${assignedSlot.offsetX}%, ${assignedSlot.offsetY}%) scale(${assignedSlot.zoom / 100})`,
                                transformOrigin: 'center center'
                              }}
                            />
                          </div>
                        )}

                        {/* Top-Left Corner */}
                        <div
                          className={`absolute top-[1px] left-[2px] sm:top-0.5 sm:left-0.5 z-10 flex flex-col items-center gap-[1px] leading-[0.88] font-card-characters ${
                            assignedImgUrl
                              ? '[text-shadow:0_0_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]'
                              : ''
                          }`}
                        >
                          <span className="text-[7px] min-[380px]:text-[8px] sm:text-xs leading-[0.88] font-card-characters">
                            {card.fontRank}
                          </span>
                          <span className="text-[6px] min-[380px]:text-[7px] sm:text-[10px] leading-[0.88] font-card-characters">
                            {card.fontSuit}
                          </span>
                        </div>

                        {/* Center Card Text */}
                        <div
                          className={`relative z-10 flex items-center justify-center gap-[1px] text-[12px] min-[380px]:text-[15px] sm:text-[22px] leading-none font-card-characters ${
                            assignedImgUrl
                              ? '[text-shadow:0_0_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]'
                              : ''
                          }`}
                        >
                          <span className="font-card-characters">{card.fontRank}</span>
                          <span className="font-card-characters">{card.fontSuit}</span>
                        </div>

                        {/* Bottom-Right Inverted Corner */}
                        <div
                          className={`absolute bottom-[1px] right-[2px] sm:bottom-0.5 sm:right-0.5 z-10 flex flex-col items-center gap-[1px] leading-[0.88] rotate-180 font-card-characters ${
                            assignedImgUrl
                              ? '[text-shadow:0_0_4px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]'
                              : ''
                          }`}
                        >
                          <span className="text-[7px] min-[380px]:text-[8px] sm:text-xs leading-[0.88] font-card-characters">
                            {card.fontRank}
                          </span>
                          <span className="text-[6px] min-[380px]:text-[7px] sm:text-[10px] leading-[0.88] font-card-characters">
                            {card.fontSuit}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Magic Flash Burst on Double Click */}
                  {isFlashing && (
                    <div
                      aria-hidden="true"
                      className="absolute -inset-1 rounded-lg bg-gradient-to-br from-white via-amber-200 to-white pointer-events-none animate-clock-flash z-20 shadow-[0_0_24px_rgba(255,255,255,0.95)]"
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Clean Reset Control below clock when any card is flipped */}
        {flippedHours.length > 0 && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleResetClock}
              className="bg-[#1b1b38] hover:bg-purple-900/50 text-amber-300 border border-amber-400/45 px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(245,158,11,0.2)] cursor-pointer transition-all active:scale-95"
            >
              <RotateCcw size={13} /> সব তাস উল্টান
            </button>
          </div>
        )}
      </div>

      {/* Modal: একটি তাস পসন্দ করুন (5 Google Drive Links + Live Bicycle Card Preview & Position/Zoom Controls) */}
      {showPickerModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#121225] border border-purple-500/50 rounded-2xl p-4 sm:p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-[0_0_40px_rgba(120,50,255,0.35)] space-y-4">
            <div className="flex justify-between items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-amber-300 flex items-center gap-2">
                <ImageIcon size={17} /> একটি তাস পসন্দ করুন (৫টি গুগল ড্রাইভ ইমেজ)
              </h3>
              <button
                type="button"
                onClick={() => setShowPickerModal(false)}
                className="text-gray-400 hover:text-white p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePickerModal} className="space-y-4">
              {/* 5 Google Drive Image Link Inputs */}
              <div className="space-y-2">
                {draftSlots.map((slot, idx) => {
                  const isActive = activeDraftIdx === idx;
                  const resolved = normalizeDriveImageUrl(slot.url);
                  return (
                    <div
                      key={idx}
                      onClick={() => setActiveDraftIdx(idx)}
                      className={`rounded-xl border p-2 flex items-center gap-2 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#1b1b3a] border-amber-400/80 shadow-[0_0_14px_rgba(245,158,11,0.2)]'
                          : 'bg-[#171732] border-purple-500/30 hover:border-purple-400/55'
                      }`}
                    >
                      <span
                        className={`shrink-0 text-[11px] font-extrabold px-2 py-1 rounded-lg ${
                          isActive
                            ? 'bg-amber-400 text-black'
                            : 'bg-purple-900/70 text-amber-200 border border-purple-500/40'
                        }`}
                      >
                        {SLOT_LABELS[idx]}
                      </span>
                      <input
                        type="text"
                        value={slot.url}
                        onFocus={() => setActiveDraftIdx(idx)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setActiveDraftIdx(idx);
                          setDraftSlots((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, url: val } : item))
                          );
                        }}
                        placeholder={`${SLOT_LABELS[idx]} গুগল ড্রাইভ ইমেজ লিংক দিন...`}
                        className="flex-1 min-w-0 bg-[#101026] border border-purple-500/30 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
                      />
                      {resolved && (
                        <span className="shrink-0 text-emerald-400" title="ইমেজ লিংক যুক্ত হয়েছে">
                          <Check size={14} />
                        </span>
                      )}
                      {slot.url.trim() !== '' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDraftSlots((prev) =>
                              prev.map((item, i) => (i === idx ? createEmptySlot() : item))
                            );
                          }}
                          className="shrink-0 bg-red-500/20 hover:bg-red-500/40 text-red-300 p-1 rounded-lg"
                          title="মুছে ফেলুন"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Live Bicycle Playing Card Preview + Position & Zoom Controls */}
              <div className="bg-[#161632] border border-amber-400/45 rounded-2xl p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">
                    {SLOT_LABELS[activeDraftIdx]} তাসের ব্যাকগ্রাউন্ড প্রিভিউ (Bicycle Playing Card)
                  </span>
                  <div className="flex items-center gap-1">
                    {SLOT_LABELS.map((lbl, idx) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setActiveDraftIdx(idx)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                          activeDraftIdx === idx
                            ? 'bg-amber-400 text-black'
                            : normalizeDriveImageUrl(draftSlots[idx]?.url || '')
                              ? 'bg-emerald-900/50 text-emerald-200 border border-emerald-500/40'
                              : 'bg-purple-950/60 text-purple-300 border border-purple-500/30'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  {/* Bicycle Playing Card Live Interactive Preview */}
                  <div className="flex flex-col items-center gap-2">
                    <div
                      onPointerDown={(e) => {
                        if (!activePreviewUrl) return;
                        e.preventDefault();
                        const rect = e.currentTarget.getBoundingClientRect();
                        previewDragRef.current = {
                          startX: e.clientX,
                          startY: e.clientY,
                          origOffsetX: activeDraft.offsetX,
                          origOffsetY: activeDraft.offsetY,
                          width: rect.width,
                          height: rect.height
                        };
                      }}
                      title={activePreviewUrl ? 'টেনে ছবিটি উপরে-নিচে বা ডানে-বামে সরান' : ''}
                      className={`w-36 sm:w-44 aspect-[5/7] bg-white rounded-xl border border-slate-200 p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.65)] select-none ${
                        activePreviewUrl ? 'cursor-move touch-none' : ''
                      }`}
                    >
                      <div className="w-full h-full rounded-lg border border-slate-300/85 relative overflow-hidden flex items-center justify-center text-neutral-950 font-card-characters bg-white">
                        {activePreviewUrl ? (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center z-0"
                          >
                            <img
                              src={activePreviewUrl}
                              alt="Card Background Preview"
                              draggable={false}
                              className="w-full h-full object-contain select-none"
                              style={{
                                transform: `translate(${activeDraft.offsetX}%, ${activeDraft.offsetY}%) scale(${activeDraft.zoom / 100})`,
                                transformOrigin: 'center center'
                              }}
                            />
                          </div>
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center p-2 text-center pointer-events-none z-0">
                            <span className="text-[10px] font-sans font-semibold text-slate-400">
                              উপরে ড্রাইভ লিংক দিলে এখানে ছবি দেখা যাবে
                            </span>
                          </div>
                        )}

                        {/* Top-Left Corner */}
                        <div
                          className={`absolute top-1 left-1 z-10 flex flex-col items-center gap-[1px] leading-[0.9] font-card-characters ${
                            activePreviewUrl
                              ? '[text-shadow:0_0_5px_rgba(255,255,255,0.98),0_0_9px_rgba(255,255,255,0.9)]'
                              : ''
                          }`}
                        >
                          <span className="text-xs sm:text-sm leading-[0.9] font-card-characters">
                            {previewCardSpec.fontRank}
                          </span>
                          <span className="text-[10px] sm:text-xs leading-[0.9] font-card-characters">
                            {previewCardSpec.fontSuit}
                          </span>
                        </div>

                        {/* Center Card Text */}
                        <div
                          className={`relative z-10 flex items-center justify-center gap-[1px] text-2xl sm:text-3xl leading-none font-card-characters ${
                            activePreviewUrl
                              ? '[text-shadow:0_0_5px_rgba(255,255,255,0.98),0_0_9px_rgba(255,255,255,0.9)]'
                              : ''
                          }`}
                        >
                          <span className="font-card-characters">{previewCardSpec.fontRank}</span>
                          <span className="font-card-characters">{previewCardSpec.fontSuit}</span>
                        </div>

                        {/* Bottom-Right Inverted Corner */}
                        <div
                          className={`absolute bottom-1 right-1 z-10 flex flex-col items-center gap-[1px] leading-[0.9] rotate-180 font-card-characters ${
                            activePreviewUrl
                              ? '[text-shadow:0_0_5px_rgba(255,255,255,0.98),0_0_9px_rgba(255,255,255,0.9)]'
                              : ''
                          }`}
                        >
                          <span className="text-xs sm:text-sm leading-[0.9] font-card-characters">
                            {previewCardSpec.fontRank}
                          </span>
                          <span className="text-[10px] sm:text-xs leading-[0.9] font-card-characters">
                            {previewCardSpec.fontSuit}
                          </span>
                        </div>
                      </div>
                    </div>
                    {activePreviewUrl && (
                      <span className="text-[10px] text-purple-200/80">
                        ছবিটি সরাসরি টেনে বা নিচের অপশন দিয়ে সাজান
                      </span>
                    )}
                  </div>

                  {/* Position (Up/Down, Left/Right) & Zoom Controls */}
                  <div className="space-y-3 text-left">
                    {/* Directional Arrow Pad */}
                    <div className="bg-[#111126] border border-purple-500/30 rounded-xl p-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-purple-200">সরান:</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveDraftSlot({
                              offsetX: Math.max(-100, activeDraft.offsetX - 5)
                            })
                          }
                          className="bg-purple-800/70 hover:bg-purple-700 text-white p-1.5 rounded-lg"
                          title="বামে"
                        >
                          <ArrowLeft size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveDraftSlot({
                              offsetY: Math.max(-100, activeDraft.offsetY - 5)
                            })
                          }
                          className="bg-purple-800/70 hover:bg-purple-700 text-white p-1.5 rounded-lg"
                          title="উপরে"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveDraftSlot({
                              offsetY: Math.min(100, activeDraft.offsetY + 5)
                            })
                          }
                          className="bg-purple-800/70 hover:bg-purple-700 text-white p-1.5 rounded-lg"
                          title="নিচে"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveDraftSlot({
                              offsetX: Math.min(100, activeDraft.offsetX + 5)
                            })
                          }
                          className="bg-purple-800/70 hover:bg-purple-700 text-white p-1.5 rounded-lg"
                          title="ডানে"
                        >
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Horizontal Slider */}
                    <div>
                      <div className="flex justify-between text-[11px] text-amber-300 font-bold mb-1">
                        <span>ডানে - বামে</span>
                        <span>{activeDraft.offsetX}%</span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={activeDraft.offsetX}
                        onChange={(e) => updateActiveDraftSlot({ offsetX: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>

                    {/* Vertical Slider */}
                    <div>
                      <div className="flex justify-between text-[11px] text-amber-300 font-bold mb-1">
                        <span>উপরে - নিচে</span>
                        <span>{activeDraft.offsetY}%</span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={activeDraft.offsetY}
                        onChange={(e) => updateActiveDraftSlot({ offsetY: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>

                    {/* Zoom In / Zoom Out Controls */}
                    <div>
                      <div className="flex justify-between items-center text-[11px] text-amber-300 font-bold mb-1 gap-1">
                        <span>জুম ({activeDraft.zoom}%)</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveDraftSlot({ zoom: Math.max(30, activeDraft.zoom - 10) })
                            }
                            className="bg-purple-800/70 hover:bg-purple-700 text-white px-2 py-0.5 rounded inline-flex items-center gap-0.5 text-[10px]"
                            title="জুম আউট"
                          >
                            <ZoomOut size={11} /> আউট
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveDraftSlot({ zoom: Math.min(250, activeDraft.zoom + 10) })
                            }
                            className="bg-purple-800/70 hover:bg-purple-700 text-white px-2 py-0.5 rounded inline-flex items-center gap-0.5 text-[10px]"
                            title="জুম ইন"
                          >
                            <ZoomIn size={11} /> ইন
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveDraftSlot({ offsetX: 0, offsetY: 0, zoom: 100 })
                            }
                            className="text-[10px] text-cyan-300 hover:underline inline-flex items-center gap-0.5 ml-1"
                            title="সাইজ রিসেট"
                          >
                            <RotateCcw size={10} /> রিসেট
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={250}
                        value={activeDraft.zoom}
                        onChange={(e) => updateActiveDraftSlot({ zoom: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPickerModal(false)}
                  className="bg-white/5 hover:bg-white/10 text-gray-300 text-xs px-4 py-2 rounded-xl"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="bg-gradient-to-r from-purple-600 to-amber-500 text-black font-extrabold text-xs px-5 py-2 rounded-xl inline-flex items-center gap-1.5 shadow hover:brightness-110"
                >
                  <Save size={13} /> সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
