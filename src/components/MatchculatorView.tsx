import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Maximize2, Minimize2, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const MATCH_CHAR_IMAGES: Record<string, string> = {
  '0': '/assets/aistudio/0_68ad1fe3.png',
  '1': '/assets/aistudio/1_cdcb5142.png',
  '2': '/assets/aistudio/2_8cbf4d3e.png',
  '3': '/assets/aistudio/3_20557da1.png',
  '4': '/assets/aistudio/4_e88aceaa.png',
  '5': '/assets/aistudio/5_eac5ccd5.png',
  '6': '/assets/aistudio/6_9a7399b2.png',
  '7': '/assets/aistudio/7_3a55fef5.png',
  '8': '/assets/aistudio/8_cb0dd5dc.png',
  '9': '/assets/aistudio/9_a700791e.png',
  '+': '/assets/aistudio/plus_82b594cf.png',
  '-': '/assets/aistudio/minus_57a65808.png',
  '×': '/assets/aistudio/Multiply_ca413ad0.png',
  '÷': '/assets/aistudio/slash_46cd3e6f.png',
  '=': '/assets/aistudio/equals_88fa8372.png',
  '.': '/assets/aistudio/Decimel_8192e069.png',
  '%': '/assets/aistudio/percent_3fef4d7f.png',
  '(': '/assets/aistudio/lbracket_ee102959.png',
  ')': '/assets/aistudio/rbracket_c7c61931.png'
};

const ACTION_BUTTON_IMAGES = {
  C: '/assets/aistudio/C_8820d0ff.png',
  backspace: '/assets/aistudio/Backspace_6a3f1004.png',
  plus: '/assets/aistudio/plus_82b594cf.png',
  slash: '/assets/aistudio/slash_46cd3e6f.png',
  minus: '/assets/aistudio/minus_57a65808.png',
  homeIcon: '/assets/aistudio/Home_Logo_deea1969.png',
  matchculatorIcon: '/assets/aistudio/____________Logo_01582692.png'
};

const ALL_MATCH_PNG_URLS = Array.from(
  new Set([
    ...Object.values(MATCH_CHAR_IMAGES),
    ACTION_BUTTON_IMAGES.C,
    ACTION_BUTTON_IMAGES.backspace,
    ACTION_BUTTON_IMAGES.plus,
    ACTION_BUTTON_IMAGES.slash,
    ACTION_BUTTON_IMAGES.minus
  ])
);

// Same-origin white-background removal cache so yellow/red matchsticks shine clearly on dark surfaces
const transparentMatchAssetCache = new Map<string, string>();
let allAssetsPreloaded = false;

function convertWhiteBgToTransparent(src: string): Promise<string> {
  const cached = transparentMatchAssetCache.get(src);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      resolve(src);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(src);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, w, h);
        const d = imageData.data;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const a = d[i + 3];
          if (a === 0) continue;

          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const chroma = maxC - minC;

          // Matchstick wood is bright yellow (high R,G, low B => high chroma), match heads are red (high chroma),
          // dark outlines have low maxC. Only background & anti-aliased edge halos have high minC + low chroma.
          if (minC >= 232 && chroma <= 28) {
            d[i + 3] = 0;
          } else if (minC >= 190 && chroma <= 36) {
            const fade = Math.max(0, Math.min(1, (232 - minC) / 42));
            d[i + 3] = Math.round(a * fade);
          } else if (maxC < 125 && chroma < 45) {
            // Convert dark ink outlines on matchsticks into rich warm amber-charcoal highlights on dark display
            d[i] = Math.min(255, r + 42);
            d[i + 1] = Math.min(255, g + 28);
            d[i + 2] = Math.min(255, b + 12);
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const outUrl = canvas.toDataURL('image/png');
        transparentMatchAssetCache.set(src, outUrl);
        resolve(outUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

function useTransparentMatchAssets(): { assetMap: Record<string, string>; ready: boolean } {
  const [assetMap, setAssetMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    ALL_MATCH_PNG_URLS.forEach((u) => {
      initial[u] = transparentMatchAssetCache.get(u) || u;
    });
    return initial;
  });
  const [ready, setReady] = useState<boolean>(() => allAssetsPreloaded);

  useEffect(() => {
    if (allAssetsPreloaded) {
      const cached: Record<string, string> = {};
      ALL_MATCH_PNG_URLS.forEach((u) => {
        cached[u] = transparentMatchAssetCache.get(u) || u;
      });
      setAssetMap(cached);
      setReady(true);
      return;
    }

    let cancelled = false;
    Promise.all(
      ALL_MATCH_PNG_URLS.map(async (u) => {
        const processed = await convertWhiteBgToTransparent(u);
        return [u, processed] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      entries.forEach(([orig, processed]) => {
        next[orig] = processed;
      });
      allAssetsPreloaded = true;
      setAssetMap(next);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return { assetMap, ready };
}

const BINARY_OPERATORS = new Set(['+', '-', '×', '÷']);

type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '×' | '÷' }
  | { type: 'percent' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeExpression(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ') {
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        if (expr[i] === '.') {
          dotCount++;
          if (dotCount > 1) return null;
        }
        numStr += expr[i];
        i++;
      }
      if (numStr === '.') return null;
      const numVal = Number(numStr);
      if (!Number.isFinite(numVal)) return null;
      tokens.push({ type: 'num', value: numVal });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '×' || ch === '÷') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ type: 'percent' });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    return null;
  }
  return tokens;
}

function insertImplicitMultiplications(tokens: Token[]): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const prev = out[out.length - 1];
    const curr = tokens[i];
    if (prev) {
      const prevEndsOperand = prev.type === 'num' || prev.type === 'rparen' || prev.type === 'percent';
      const currStartsOperand = curr.type === 'num' || curr.type === 'lparen';
      if (prevEndsOperand && currStartsOperand) {
        out.push({ type: 'op', value: '×' });
      }
    }
    out.push(curr);
  }
  return out;
}

function evaluateMathExpression(rawExpr: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = rawExpr.trim();
  if (!trimmed) return { ok: false, error: '' };

  let openParens = 0;
  let closeParens = 0;
  for (const ch of trimmed) {
    if (ch === '(') openParens++;
    else if (ch === ')') closeParens++;
  }
  const balancedExpr = openParens > closeParens ? trimmed + ')'.repeat(openParens - closeParens) : trimmed;

  const rawTokens = tokenizeExpression(balancedExpr);
  if (!rawTokens || rawTokens.length === 0) {
    return { ok: false, error: 'অবৈধ হিসাব' };
  }
  const tokens = insertImplicitMultiplications(rawTokens);

  let pos = 0;
  let divisionByZero = false;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (true) {
      const t = peek();
      if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        left = t.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t && t.type === 'op' && (t.value === '×' || t.value === '÷')) {
        consume();
        const right = parseUnary();
        if (t.value === '×') {
          left = left * right;
        } else {
          if (right === 0) {
            divisionByZero = true;
            return NaN;
          }
          left = left / right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): number => {
    const t = peek();
    if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const val = parseUnary();
      return t.value === '-' ? -val : val;
    }
    return parsePostfix();
  };

  const parsePostfix = (): number => {
    let val = parsePrimary();
    while (true) {
      const t = peek();
      if (t && t.type === 'percent') {
        consume();
        val = val / 100;
      } else {
        break;
      }
    }
    return val;
  };

  const parsePrimary = (): number => {
    const t = peek();
    if (!t) throw new Error('Unexpected end');
    if (t.type === 'num') {
      consume();
      return t.value;
    }
    if (t.type === 'lparen') {
      consume();
      const val = parseExpression();
      const close = peek();
      if (!close || close.type !== 'rparen') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return val;
    }
    throw new Error('Unexpected token');
  };

  try {
    const result = parseExpression();
    if (divisionByZero) {
      return { ok: false, error: '০ দিয়ে ভাগ করা যায় না' };
    }
    if (pos !== tokens.length || !Number.isFinite(result)) {
      return { ok: false, error: 'অবৈধ হিসাব' };
    }
    return { ok: true, value: result };
  } catch {
    return { ok: false, error: 'অবৈধ হিসাব' };
  }
}

function formatResultNumber(val: number): string {
  if (!Number.isFinite(val)) return '';
  if (Math.abs(val) >= 1e12) {
    return val.toExponential(4).replace(/\.?0+e/, 'e');
  }
  const rounded = Number(val.toFixed(4));
  const cleaned = Object.is(rounded, -0) ? 0 : rounded;
  return String(cleaned);
}

interface MatchTokenSequenceProps {
  text: string;
  assetMap: Record<string, string>;
  assetsReady: boolean;
  size?: 'lg' | 'md' | 'sm' | 'xs';
  dimmed?: boolean;
  compact?: boolean;
}

function MatchTokenSequence({ text, assetMap, assetsReady, size = 'lg', dimmed = false, compact = false }: MatchTokenSequenceProps) {
  const digitHeightClass = compact
    ? size === 'lg'
      ? 'h-[clamp(28px,5.2dvh,48px)]'
      : size === 'md'
        ? 'h-[clamp(22px,3.8dvh,36px)]'
        : size === 'sm'
          ? 'h-[clamp(18px,3dvh,26px)]'
          : 'h-[clamp(16px,2.5dvh,22px)]'
    : size === 'lg'
      ? 'h-12 sm:h-14'
      : size === 'md'
        ? 'h-8 sm:h-10'
        : size === 'sm'
          ? 'h-6 sm:h-7'
          : 'h-5 sm:h-6';
  const symbolHeightClass = compact
    ? size === 'lg'
      ? 'h-[clamp(22px,4.1dvh,38px)]'
      : size === 'md'
        ? 'h-[clamp(18px,3.1dvh,28px)]'
        : size === 'sm'
          ? 'h-[clamp(14px,2.4dvh,20px)]'
          : 'h-[clamp(13px,2.1dvh,16px)]'
    : size === 'lg'
      ? 'h-9 sm:h-10'
      : size === 'md'
        ? 'h-6 sm:h-7'
        : size === 'sm'
          ? 'h-4.5 sm:h-5'
          : 'h-4';
  const dotHeightClass = compact
    ? size === 'lg'
      ? 'h-[clamp(22px,4.1dvh,38px)]'
      : size === 'md'
        ? 'h-[clamp(18px,3.1dvh,28px)]'
        : size === 'sm'
          ? 'h-[clamp(14px,2.4dvh,20px)]'
          : 'h-[clamp(13px,2.1dvh,16px)]'
    : size === 'lg'
      ? 'h-9 sm:h-10'
      : size === 'md'
        ? 'h-6 sm:h-7'
        : size === 'sm'
          ? 'h-4.5 sm:h-5'
          : 'h-4';
  const textFallbackClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl'
      : size === 'md'
        ? 'text-lg sm:text-xl'
        : 'text-sm';

  const chars = Array.from(text);

  return (
    <span className={`inline-flex flex-wrap items-center justify-end gap-y-1 ${dimmed ? 'opacity-60' : ''}`}>
      {chars.map((ch, idx) => {
        const prevCh = idx > 0 ? chars[idx - 1] : '';
        const origSrc = MATCH_CHAR_IMAGES[ch];
        if (!origSrc || !assetsReady) {
          return (
            <span
              key={`${idx}-${ch}`}
              className={`font-mono font-black text-amber-200 px-0.5 select-none ${textFallbackClass}`}
            >
              {ch}
            </span>
          );
        }

        const resolvedSrc = assetMap[origSrc] || origSrc;
        const isDigit = ch >= '0' && ch <= '9';
        const isDot = ch === '.';
        const isParen = ch === '(' || ch === ')';
        const hClass = isDigit || isParen ? digitHeightClass : isDot ? dotHeightClass : symbolHeightClass;

        let leftOverlapClass = '';
        if (idx > 0) {
          const involvesOne = ch === '1' || prevCh === '1';
          const involvesDot = ch === '.' || prevCh === '.';
          const involvesParen = isParen || prevCh === '(' || prevCh === ')';
          if (size === 'lg') {
            leftOverlapClass = involvesOne
              ? ch === '1' && prevCh === '1'
                ? '-ml-7 sm:-ml-8'
                : '-ml-5 sm:-ml-6'
              : involvesDot
                ? '-ml-4 sm:-ml-5'
                : involvesParen
                  ? '-ml-4 sm:-ml-5'
                  : isDigit && prevCh >= '0' && prevCh <= '9'
                    ? '-ml-3.5 sm:-ml-4'
                    : '-ml-2 sm:-ml-2.5';
          } else if (size === 'md') {
            leftOverlapClass = involvesOne
              ? '-ml-4 sm:-ml-5'
              : involvesDot || involvesParen
                ? '-ml-3 sm:-ml-3.5'
                : '-ml-2 sm:-ml-2.5';
          } else {
            leftOverlapClass = involvesOne
              ? '-ml-3'
              : involvesDot || involvesParen
                ? '-ml-2.5'
                : '-ml-1.5';
          }
        }

        return (
          <span
            key={`${idx}-${ch}`}
            className={`relative inline-flex items-center justify-center shrink-0 pointer-events-none select-none ${leftOverlapClass}`}
          >
            {/* Primary transparent matchstick glyph enhanced for dark gunpowder display */}
            <img
              src={resolvedSrc}
              alt={ch}
              draggable={false}
              className={`${hClass} w-auto object-contain brightness-[1.14] contrast-[1.35] saturate-[1.35] drop-shadow-[0_0_2px_rgba(253,224,71,0.55)] select-none`}
            />
            {/* Micro-offset overlay pass makes the matchstick strokes look bold on dark display */}
            <img
              src={resolvedSrc}
              alt=""
              aria-hidden="true"
              draggable={false}
              className={`absolute top-0 left-0 ${hClass} w-auto object-contain brightness-[1.12] contrast-[1.3] saturate-[1.35] opacity-75 translate-x-[0.7px] translate-y-[0.7px] select-none`}
            />
          </span>
        );
      })}
    </span>
  );
}

interface DarkKeyImageProps {
  origSrc: string;
  alt: string;
  assetMap: Record<string, string>;
  assetsReady: boolean;
  className: string;
  fallbackText?: string;
}

function DarkKeyImage({ origSrc, alt, assetMap, assetsReady, className, fallbackText }: DarkKeyImageProps) {
  if (!assetsReady) {
    return (
      <span className="text-lg font-black text-amber-200 pointer-events-none select-none">
        {fallbackText || alt}
      </span>
    );
  }
  const resolved = assetMap[origSrc] || origSrc;
  return (
    <span className="relative inline-flex items-center justify-center pointer-events-none select-none">
      <img
        src={resolved}
        alt={alt}
        draggable={false}
        className={`${className} w-auto object-contain brightness-[1.12] contrast-[1.28] saturate-[1.3] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]`}
      />
      <img
        src={resolved}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`absolute top-0 left-0 ${className} w-auto object-contain brightness-[1.12] contrast-[1.25] opacity-55 translate-x-[0.5px] translate-y-[0.5px]`}
      />
    </span>
  );
}

interface MatchculatorViewProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export default function MatchculatorView({ isFullscreen = false, onToggleFullscreen }: MatchculatorViewProps) {
  const [expression, setExpression] = useState<string>('');
  const [historyExpr, setHistoryExpr] = useState<string>('');
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [showShortcutModal, setShowShortcutModal] = useState<boolean>(false);
  const [shortcutCopied, setShortcutCopied] = useState<boolean>(false);
  const [shortcutSavedToast, setShortcutSavedToast] = useState<boolean>(false);

  const { assetMap, ready: assetsReady } = useTransparentMatchAssets();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Bind dedicated Matchculator manifest while this view is mounted so "Add to Home Screen" / PWA Install
  // saves a direct shortcut to ?page=inner_tab_matchculator with title "ম্যাচকুলেটর".
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const manifestLink = document.querySelector('link[rel="manifest"]');
    const prevManifestHref = manifestLink?.getAttribute('href') || '/manifest.webmanifest';
    let createdManifest = false;
    let targetManifestLink = manifestLink;
    if (!targetManifestLink) {
      targetManifestLink = document.createElement('link');
      targetManifestLink.setAttribute('rel', 'manifest');
      document.head.appendChild(targetManifestLink);
      createdManifest = true;
    }
    targetManifestLink.setAttribute('href', '/matchculator-manifest.webmanifest');

    const appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    const prevAppleTitle = appleTitleMeta?.getAttribute('content') || 'Shahani';
    appleTitleMeta?.setAttribute('content', 'ম্যাচকুলেটর');

    return () => {
      if (createdManifest) {
        targetManifestLink?.remove();
      } else {
        targetManifestLink?.setAttribute('href', prevManifestHref);
      }
      appleTitleMeta?.setAttribute('content', prevAppleTitle);
    };
  }, []);

  const matchculatorDirectUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/?page=inner_tab_matchculator';
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('page', 'inner_tab_matchculator');
    nextUrl.hash = '#inner_tab_matchculator';
    return nextUrl.toString();
  }, []);

  const handleInstallShortcutClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        setShortcutSavedToast(true);
        setTimeout(() => setShortcutSavedToast(false), 4000);
        return;
      }
    }
    setShowShortcutModal(true);
  };

  const handleShareDirectLink = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'ম্যাচকুলেটর - শাহানী রাজীব',
          text: 'দিয়াশলাই কাঠির ক্যালকুলেটর সরাসরি ফোনে ব্যবহার করুন:',
          url: matchculatorDirectUrl
        });
        return;
      } catch {
        // user cancelled or unavailable -> fallback to copy
      }
    }
    navigator.clipboard?.writeText(matchculatorDirectUrl).catch(() => {});
    setShortcutCopied(true);
    setTimeout(() => setShortcutCopied(false), 2000);
  };

  const handleDigit = (digit: string) => {
    setErrorMessage('');
    if (justEvaluated) {
      setExpression(digit);
      setHistoryExpr('');
      setJustEvaluated(false);
      return;
    }
    setExpression((prev) => {
      if (prev.length >= 28) return prev;
      const match = prev.match(/(\d*\.?\d*)$/);
      const currentNum = match ? match[1] : '';
      if (currentNum === '0' && digit === '0') return prev;
      if (currentNum === '0' && digit !== '0') return prev.slice(0, -1) + digit;
      return prev + digit;
    });
  };

  const handleDecimal = () => {
    setErrorMessage('');
    if (justEvaluated) {
      setExpression('0.');
      setHistoryExpr('');
      setJustEvaluated(false);
      return;
    }
    setExpression((prev) => {
      if (prev.length >= 28) return prev;
      const match = prev.match(/(\d*\.?\d*)$/);
      const currentNum = match ? match[1] : '';
      if (currentNum.includes('.')) return prev;
      if (!currentNum) {
        return prev + '0.';
      }
      return prev + '.';
    });
  };

  const handleOperator = (op: '+' | '-' | '×' | '÷') => {
    setErrorMessage('');
    if (justEvaluated) {
      setJustEvaluated(false);
      setHistoryExpr('');
    }
    setExpression((prev) => {
      if (!prev) {
        return op === '-' ? '-' : '';
      }
      if (prev.length >= 28) return prev;
      const last = prev[prev.length - 1];
      if (last === '(') {
        return op === '-' ? prev + '-' : prev;
      }
      if (BINARY_OPERATORS.has(last)) {
        const beforeLast = prev[prev.length - 2];
        if ((beforeLast === undefined || beforeLast === '(') && last === '-' && op !== '-') {
          return prev;
        }
        return prev.slice(0, -1) + op;
      }
      return prev + op;
    });
  };

  const handlePercent = () => {
    setErrorMessage('');
    if (justEvaluated) {
      setJustEvaluated(false);
      setHistoryExpr('');
    }
    setExpression((prev) => {
      if (!prev || prev.length >= 28) return prev;
      const last = prev[prev.length - 1];
      if ((last >= '0' && last <= '9') || last === ')') {
        return prev + '%';
      }
      return prev;
    });
  };

  const handleOpenBracket = () => {
    setErrorMessage('');
    if (justEvaluated) {
      setExpression('(');
      setHistoryExpr('');
      setJustEvaluated(false);
      return;
    }
    setExpression((prev) => (prev.length >= 28 ? prev : prev + '('));
  };

  const handleCloseBracket = () => {
    setErrorMessage('');
    setJustEvaluated(false);
    setExpression((prev) => {
      if (prev.length >= 28) return prev;
      let openCount = 0;
      let closeCount = 0;
      for (const ch of prev) {
        if (ch === '(') openCount++;
        else if (ch === ')') closeCount++;
      }
      if (openCount <= closeCount) return prev;
      const last = prev[prev.length - 1];
      if (!last || last === '(' || BINARY_OPERATORS.has(last)) return prev;
      return prev + ')';
    });
  };

  const handleToggleSign = () => {
    setErrorMessage('');
    if (justEvaluated) {
      setJustEvaluated(false);
      setHistoryExpr('');
    }
    setExpression((prev) => {
      if (!prev) return '-';
      if (prev === '-') return '';

      const wrappedNegMatch = prev.match(/\(-(\d*\.?\d+)\)$/);
      if (wrappedNegMatch) {
        return prev.slice(0, -wrappedNegMatch[0].length) + wrappedNegMatch[1];
      }

      const fullNegMatch = prev.match(/^-(\d*\.?\d+)$/);
      if (fullNegMatch) {
        return fullNegMatch[1];
      }

      if (prev.endsWith('(-')) {
        return prev.slice(0, -2);
      }

      const trailingNumMatch = prev.match(/(\d*\.?\d+)$/);
      if (trailingNumMatch) {
        const numStr = trailingNumMatch[1];
        const prefix = prev.slice(0, -numStr.length);
        if (!prefix) {
          return `-${numStr}`;
        }
        return `${prefix}(-${numStr})`;
      }

      const last = prev[prev.length - 1];
      if (BINARY_OPERATORS.has(last) || last === '(') {
        return `${prev}(-`;
      }

      return prev;
    });
  };

  const handleBackspace = () => {
    setErrorMessage('');
    if (justEvaluated) {
      setJustEvaluated(false);
      setHistoryExpr('');
    }
    setExpression((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setExpression('');
    setHistoryExpr('');
    setJustEvaluated(false);
    setErrorMessage('');
  };

  const handleEquals = () => {
    if (!expression) return;
    const res = evaluateMathExpression(expression);
    if (!res.ok) {
      setErrorMessage(res.error || 'অবৈধ হিসাব');
      return;
    }
    const formatted = formatResultNumber(res.value);
    setHistoryExpr(expression);
    setExpression(formatted);
    setJustEvaluated(true);
    setErrorMessage('');
  };

  const livePreview = useMemo(() => {
    if (!expression || justEvaluated) return null;
    const hasCalculationOp = /[+\-×÷%()]/.test(expression);
    if (!hasCalculationOp) return null;
    let previewCandidate = expression;
    while (
      previewCandidate.length > 0 &&
      (BINARY_OPERATORS.has(previewCandidate[previewCandidate.length - 1]) ||
        previewCandidate[previewCandidate.length - 1] === '(')
    ) {
      previewCandidate = previewCandidate.slice(0, -1);
    }
    if (!previewCandidate || !/[+\-×÷%()]/.test(previewCandidate)) return null;
    const res = evaluateMathExpression(previewCandidate);
    if (!res.ok) return null;
    return formatResultNumber(res.value);
  }, [expression, justEvaluated]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k >= '0' && k <= '9') {
        e.preventDefault();
        handleDigit(k);
      } else if (k === '.') {
        e.preventDefault();
        handleDecimal();
      } else if (k === '+') {
        e.preventDefault();
        handleOperator('+');
      } else if (k === '-') {
        e.preventDefault();
        handleOperator('-');
      } else if (k === '*') {
        e.preventDefault();
        handleOperator('×');
      } else if (k === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (k === '%') {
        e.preventDefault();
        handlePercent();
      } else if (k === '(') {
        e.preventDefault();
        handleOpenBracket();
      } else if (k === ')') {
        e.preventDefault();
        handleCloseBracket();
      } else if (k === 'Enter' || k === '=') {
        e.preventDefault();
        handleEquals();
      } else if (k === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (k === 'Escape' || k === 'Delete') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isPlaceholderZero = expression === '';
  const displayMainText = expression || '0';
  const mainDisplaySize: 'lg' | 'md' | 'sm' | 'xs' =
    displayMainText.length <= 9
      ? 'lg'
      : displayMainText.length <= 14
        ? 'md'
        : displayMainText.length <= 20
          ? 'sm'
          : 'xs';

  const keypadBtnHeightClass = isFullscreen ? 'h-full min-h-[32px] max-h-[58px]' : 'h-14 sm:h-15';
  const keypadDigitClass = isFullscreen ? 'h-[clamp(22px,4.1dvh,42px)]' : 'h-11 sm:h-12';
  const keypadOpClass = isFullscreen ? 'h-[clamp(20px,3.7dvh,38px)]' : 'h-10 sm:h-11';
  const keypadPlusMinusClass = isFullscreen ? 'h-[clamp(14px,2.6dvh,26px)]' : 'h-6 sm:h-7';

  return (
    <div
      className={
        isFullscreen
          ? 'w-full h-full min-h-0 flex flex-col items-center justify-center gap-1.5 sm:gap-2 py-0.5'
          : 'py-2 sm:py-4 flex flex-col items-center gap-3.5'
      }
    >
      {/* Dark Gunpowder & Match-Head Outer Chassis */}
      <div
        className={
          isFullscreen
            ? 'w-full max-w-[404px] flex-1 min-h-0 max-h-[620px] sm:max-h-[660px] bg-gradient-to-b from-[#2A1C1A] via-[#1B1312] to-[#0F0B0B] rounded-[28px] sm:rounded-[34px] p-2 sm:p-2.5 border border-[#6E2620]/80 shadow-[0_24px_60px_rgba(0,0,0,0.75),0_0_24px_rgba(153,27,27,0.2)] select-none flex flex-col'
            : 'w-full max-w-[404px] bg-gradient-to-b from-[#2A1C1A] via-[#1B1312] to-[#0F0B0B] rounded-[34px] p-2.5 sm:p-3 border border-[#6E2620]/80 shadow-[0_24px_60px_rgba(0,0,0,0.75),0_0_24px_rgba(153,27,27,0.2)] select-none'
        }
        role="region"
        aria-label="ম্যাচকুলেটর ক্যালকুলেটর"
      >
        {/* Dark Charred-Wood & Gunpowder Inner Faceplate */}
        <div
          className={
            isFullscreen
              ? 'flex-1 min-h-0 bg-gradient-to-b from-[#231B19] via-[#1A1413] to-[#130E0E] rounded-[22px] sm:rounded-[26px] p-2.5 sm:p-3.5 border border-[#47312A] shadow-[inset_0_1px_6px_rgba(255,215,150,0.06)] flex flex-col gap-1.5 sm:gap-2'
              : 'bg-gradient-to-b from-[#231B19] via-[#1A1413] to-[#130E0E] rounded-[26px] p-3.5 sm:p-4 border border-[#47312A] shadow-[inset_0_1px_6px_rgba(255,215,150,0.06)]'
          }
        >
          {/* Calculator Top Display Header: Home Icon + Larger "ম্যাচকুলেটর" (no colon) + Creator Credit */}
          <div className={`flex items-center justify-between gap-2 px-1 ${isFullscreen ? 'pb-0.5 shrink-0' : 'pb-3'}`}>
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <img
                src={ACTION_BUTTON_IMAGES.homeIcon}
                alt="হোম"
                draggable={false}
                className={`${isFullscreen ? 'w-8 h-8 sm:w-10 sm:h-10' : 'w-10 h-10 sm:w-11 sm:h-11'} object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] shrink-0`}
              />
              <div className="min-w-0 leading-snug">
                <div className={`${isFullscreen ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'} font-black text-[#FFF3D1] tracking-wide font-['Aikya','Poppins',sans-serif] truncate`}>
                  ম্যাচকুলেটর
                </div>
                <div className={`${isFullscreen ? 'text-[10.5px] sm:text-xs' : 'text-[11.5px] sm:text-xs'} font-extrabold text-[#FCA5A5] font-['Aikya','Poppins',sans-serif] leading-tight truncate`}>
                  আইডিয়া ও ক্রিয়েটর: শাহানী রাজীব
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="w-2.5 h-3.5 rounded-sm bg-gradient-to-b from-[#B91C1C] via-[#7F1D1D] to-[#2B1514] border border-[#991B1B]/80 inline-block" aria-hidden="true" />
              <span className="w-2.5 h-3.5 rounded-sm bg-gradient-to-b from-[#B91C1C] via-[#7F1D1D] to-[#2B1514] border border-[#991B1B]/80 inline-block" aria-hidden="true" />
              <span className="w-2.5 h-3.5 rounded-sm bg-gradient-to-b from-[#B91C1C] via-[#7F1D1D] to-[#2B1514] border border-[#991B1B]/80 inline-block" aria-hidden="true" />
            </div>
          </div>

          {/* Dark Gunpowder Bezel + Deep Dark Charcoal LCD Display */}
          <div className={`${isFullscreen ? 'shrink-0 rounded-[18px] sm:rounded-[22px] p-1 sm:p-1.5' : 'p-1.5 rounded-[22px]'} bg-gradient-to-b from-[#171211] via-[#100D0D] to-[#090707] border border-[#5A2520]/80 shadow-[0_8px_20px_rgba(0,0,0,0.6)]`}>
            <div
              className={
                isFullscreen
                  ? 'bg-gradient-to-b from-[#161211] via-[#100D0C] to-[#0A0808] rounded-[14px] sm:rounded-[16px] px-3 sm:px-4 py-1.5 sm:py-2 border border-[#322420] shadow-[inset_0_3px_10px_rgba(0,0,0,0.9)] h-[clamp(86px,15.5dvh,132px)] flex flex-col justify-between overflow-hidden'
                  : 'bg-gradient-to-b from-[#161211] via-[#100D0C] to-[#0A0808] rounded-[16px] px-3.5 sm:px-4 py-2.5 border border-[#322420] shadow-[inset_0_3px_10px_rgba(0,0,0,0.9)] min-h-[138px] flex flex-col justify-between'
              }
            >
              {/* History / Previous expression row */}
              <div className={`${isFullscreen ? 'min-h-[16px] sm:min-h-[20px]' : 'min-h-[24px]'} flex items-center justify-end w-full`}>
                {justEvaluated && historyExpr && (
                  <div className="w-full flex items-center justify-end">
                    <MatchTokenSequence
                      text={historyExpr}
                      assetMap={assetMap}
                      assetsReady={assetsReady}
                      size={historyExpr.length > 15 ? 'xs' : 'sm'}
                      dimmed
                      compact={isFullscreen}
                    />
                  </div>
                )}
              </div>

              {/* Primary expression / result row */}
              <div className={`${isFullscreen ? 'flex-1 min-h-0' : 'min-h-[60px] py-0.5'} flex items-center justify-end w-full`}>
                <div className="w-full flex items-center justify-end">
                  <MatchTokenSequence
                    text={displayMainText}
                    assetMap={assetMap}
                    assetsReady={assetsReady}
                    size={mainDisplaySize}
                    dimmed={isPlaceholderZero}
                    compact={isFullscreen}
                  />
                </div>
              </div>

              {/* Live Preview / Error row */}
              <div className={`${isFullscreen ? 'min-h-[20px] sm:min-h-[26px]' : 'min-h-[30px]'} flex items-center justify-end w-full`}>
                {errorMessage ? (
                  <span className="text-xs font-black text-rose-400">{errorMessage}</span>
                ) : livePreview !== null ? (
                  <div className="w-full flex items-center justify-end">
                    <MatchTokenSequence
                      text={`=${livePreview}`}
                      assetMap={assetMap}
                      assetsReady={assetsReady}
                      size={livePreview.length > 14 ? 'sm' : 'md'}
                      dimmed
                      compact={isFullscreen}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Large Bracket Strip (Dark Gunpowder Ash) */}
          <div className={`grid grid-cols-2 ${isFullscreen ? 'gap-2 shrink-0' : 'gap-2.5 mt-3 mb-2.5'}`}>
            <button
              type="button"
              onClick={handleOpenBracket}
              aria-label="প্রথম ব্রাকেট ("
              title="প্রথম ব্রাকেট ("
              className={`${isFullscreen ? 'h-[clamp(34px,5.6dvh,48px)] rounded-xl sm:rounded-2xl' : 'h-13 sm:h-14 rounded-2xl'} bg-gradient-to-b from-[#2A2625] to-[#1A1716] hover:from-[#342E2C] hover:to-[#211D1C] active:translate-y-[2px] border border-[#473F3B] shadow-[0_3px_0_#0A0808] active:shadow-[0_1px_0_#0A0808] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['(']}
                alt="("
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={`${isFullscreen ? 'h-[clamp(24px,4.2dvh,42px)]' : 'h-11 sm:h-12'} scale-125`}
              />
            </button>
            <button
              type="button"
              onClick={handleCloseBracket}
              aria-label="দ্বিতীয় ব্রাকেট )"
              title="দ্বিতীয় ব্রাকেট )"
              className={`${isFullscreen ? 'h-[clamp(34px,5.6dvh,48px)] rounded-xl sm:rounded-2xl' : 'h-13 sm:h-14 rounded-2xl'} bg-gradient-to-b from-[#2A2625] to-[#1A1716] hover:from-[#342E2C] hover:to-[#211D1C] active:translate-y-[2px] border border-[#473F3B] shadow-[0_3px_0_#0A0808] active:shadow-[0_1px_0_#0A0808] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES[')']}
                alt=")"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={`${isFullscreen ? 'h-[clamp(24px,4.2dvh,42px)]' : 'h-11 sm:h-12'} scale-125`}
              />
            </button>
          </div>

          {/* Main 4x5 All-Dark Matchstick & Gunpowder Keypad */}
          <div className={isFullscreen ? 'flex-1 min-h-0 grid grid-cols-4 grid-rows-5 gap-1.5 sm:gap-2.5' : 'grid grid-cols-4 gap-2.5 sm:gap-3'}>
            {/* Row 1: C, %, Backspace, ÷ */}
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear (C)"
              title="সম্পূর্ণ মুছুন (C)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#451A1A] to-[#2B0F0F] hover:from-[#572020] hover:to-[#361313] active:translate-y-[2px] border border-[#7F1D1D] shadow-[0_3px_0_#140707] active:shadow-[0_1px_0_#140707] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400`}
            >
              <DarkKeyImage
                origSrc={ACTION_BUTTON_IMAGES.C}
                alt="C"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadOpClass}
              />
            </button>

            <button
              type="button"
              onClick={handlePercent}
              aria-label="শতকরা (%)"
              title="শতকরা (%)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#2A2625] to-[#1A1716] hover:from-[#342E2C] hover:to-[#211D1C] active:translate-y-[2px] border border-[#473F3B] shadow-[0_3px_0_#0A0808] active:shadow-[0_1px_0_#0A0808] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['%']}
                alt="%"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadOpClass}
              />
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Backspace (⌫)"
              title="শেষ অঙ্ক মুছুন"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#3A271B] to-[#241810] hover:from-[#473021] hover:to-[#2E1E14] active:translate-y-[2px] border border-[#6E492F] shadow-[0_3px_0_#120B07] active:shadow-[0_1px_0_#120B07] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <DarkKeyImage
                origSrc={ACTION_BUTTON_IMAGES.backspace}
                alt="⌫"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadDigitClass}
              />
            </button>

            <button
              type="button"
              onClick={() => handleOperator('÷')}
              aria-label="ভাগ (÷)"
              title="ভাগ (÷)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#3D1B1A] to-[#251010] hover:from-[#4C2220] hover:to-[#2F1414] active:translate-y-[2px] border border-[#6E2623] shadow-[0_3px_0_#120707] active:shadow-[0_1px_0_#120707] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['÷']}
                alt="÷"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadOpClass}
              />
            </button>

            {/* Row 2: 7, 8, 9, × */}
            {(['7', '8', '9'] as const).map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                aria-label={digit}
                className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#2F2825] to-[#1D1816] hover:from-[#3A312D] hover:to-[#241E1C] active:translate-y-[2px] border border-[#4D413B] shadow-[0_3px_0_#0A0807] active:shadow-[0_1px_0_#0A0807] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
              >
                <DarkKeyImage
                  origSrc={MATCH_CHAR_IMAGES[digit]}
                  alt={digit}
                  assetMap={assetMap}
                  assetsReady={assetsReady}
                  className={keypadDigitClass}
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() => handleOperator('×')}
              aria-label="গুণ (×)"
              title="গুণ (×)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#3D1B1A] to-[#251010] hover:from-[#4C2220] hover:to-[#2F1414] active:translate-y-[2px] border border-[#6E2623] shadow-[0_3px_0_#120707] active:shadow-[0_1px_0_#120707] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['×']}
                alt="×"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadOpClass}
              />
            </button>

            {/* Row 3: 4, 5, 6, - */}
            {(['4', '5', '6'] as const).map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                aria-label={digit}
                className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#2F2825] to-[#1D1816] hover:from-[#3A312D] hover:to-[#241E1C] active:translate-y-[2px] border border-[#4D413B] shadow-[0_3px_0_#0A0807] active:shadow-[0_1px_0_#0A0807] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
              >
                <DarkKeyImage
                  origSrc={MATCH_CHAR_IMAGES[digit]}
                  alt={digit}
                  assetMap={assetMap}
                  assetsReady={assetsReady}
                  className={keypadDigitClass}
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() => handleOperator('-')}
              aria-label="বিয়োগ (-)"
              title="বিয়োগ (-)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#3D1B1A] to-[#251010] hover:from-[#4C2220] hover:to-[#2F1414] active:translate-y-[2px] border border-[#6E2623] shadow-[0_3px_0_#120707] active:shadow-[0_1px_0_#120707] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['-']}
                alt="-"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadOpClass}
              />
            </button>

            {/* Row 4: 1, 2, 3, + */}
            {(['1', '2', '3'] as const).map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                aria-label={digit}
                className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#2F2825] to-[#1D1816] hover:from-[#3A312D] hover:to-[#241E1C] active:translate-y-[2px] border border-[#4D413B] shadow-[0_3px_0_#0A0807] active:shadow-[0_1px_0_#0A0807] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
              >
                <DarkKeyImage
                  origSrc={MATCH_CHAR_IMAGES[digit]}
                  alt={digit}
                  assetMap={assetMap}
                  assetsReady={assetsReady}
                  className={keypadDigitClass}
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() => handleOperator('+')}
              aria-label="যোগ (+)"
              title="যোগ (+)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#3D1B1A] to-[#251010] hover:from-[#4C2220] hover:to-[#2F1414] active:translate-y-[2px] border border-[#6E2623] shadow-[0_3px_0_#120707] active:shadow-[0_1px_0_#120707] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['+']}
                alt="+"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadOpClass}
              />
            </button>

            {/* Row 5: +/-, 0, ., = */}
            <button
              type="button"
              onClick={handleToggleSign}
              aria-label="Plus/Minus (+/-)"
              title="ধনাত্মক / ঋণাত্মক (+/-)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#2A2625] to-[#1A1716] hover:from-[#342E2C] hover:to-[#211D1C] active:translate-y-[2px] border border-[#473F3B] shadow-[0_3px_0_#0A0808] active:shadow-[0_1px_0_#0A0808] flex items-center justify-center px-1 transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <span className="inline-flex items-center justify-center pointer-events-none">
                <span className="-mr-2.5">
                  <DarkKeyImage
                    origSrc={ACTION_BUTTON_IMAGES.plus}
                    alt="+"
                    assetMap={assetMap}
                    assetsReady={assetsReady}
                    className={keypadPlusMinusClass}
                  />
                </span>
                <DarkKeyImage
                  origSrc={ACTION_BUTTON_IMAGES.slash}
                  alt="/"
                  assetMap={assetMap}
                  assetsReady={assetsReady}
                  className={keypadPlusMinusClass}
                />
                <span className="-ml-2.5">
                  <DarkKeyImage
                    origSrc={ACTION_BUTTON_IMAGES.minus}
                    alt="-"
                    assetMap={assetMap}
                    assetsReady={assetsReady}
                    className={keypadPlusMinusClass}
                  />
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleDigit('0')}
              aria-label="0"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#2F2825] to-[#1D1816] hover:from-[#3A312D] hover:to-[#241E1C] active:translate-y-[2px] border border-[#4D413B] shadow-[0_3px_0_#0A0807] active:shadow-[0_1px_0_#0A0807] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['0']}
                alt="0"
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadDigitClass}
              />
            </button>

            <button
              type="button"
              onClick={handleDecimal}
              aria-label="দশমিক (.)"
              title="দশমিক (.)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#2F2825] to-[#1D1816] hover:from-[#3A312D] hover:to-[#241E1C] active:translate-y-[2px] border border-[#4D413B] shadow-[0_3px_0_#0A0807] active:shadow-[0_1px_0_#0A0807] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['.']}
                alt="."
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadDigitClass}
              />
            </button>

            <button
              type="button"
              onClick={handleEquals}
              aria-label="সমান (=)"
              title="ফলাফল (=)"
              className={`${keypadBtnHeightClass} rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#422814] to-[#29170A] hover:from-[#54331A] hover:to-[#361E0D] active:translate-y-[2px] border border-[#8A4F1E] shadow-[0_3px_0_#140B04] active:shadow-[0_1px_0_#140B04] flex items-center justify-center transition-all duration-100 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <DarkKeyImage
                origSrc={MATCH_CHAR_IMAGES['=']}
                alt="="
                assetMap={assetMap}
                assetsReady={assetsReady}
                className={keypadOpClass}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Save Direct Phone Shortcut + Fullscreen Toggle Buttons below Calculator */}
      <div className={`w-full max-w-[404px] shrink-0 ${isFullscreen ? 'space-y-1.5 sm:space-y-2' : 'space-y-2.5'}`}>
        <button
          type="button"
          onClick={handleInstallShortcutClick}
          className={`w-full ${
            isFullscreen
              ? 'min-h-[38px] sm:min-h-[44px] px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-xs sm:text-sm'
              : 'min-h-[50px] px-4 py-3 rounded-2xl text-sm'
          } bg-gradient-to-r from-[#2A1D1B] via-[#3B211E] to-[#2A1D1B] hover:from-[#362421] hover:via-[#4A2723] hover:to-[#362421] active:scale-[0.99] border border-[#8B332B] text-[#FFF3D1] font-bold shadow-[0_8px_22px_rgba(0,0,0,0.5)] flex items-center justify-center gap-2 transition-all cursor-pointer touch-manipulation font-['Aikya','Poppins',sans-serif]`}
        >
          <Smartphone size={isFullscreen ? 16 : 18} className="text-amber-300 shrink-0" />
          <span>আপনার ফোনে ব্যবহার করুন</span>
        </button>

        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`w-full ${
              isFullscreen
                ? 'min-h-[36px] sm:min-h-[42px] px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-xs sm:text-sm'
                : 'min-h-[48px] px-4 py-2.5 rounded-2xl text-sm'
            } bg-[#181211]/95 hover:bg-[#241A18] active:scale-[0.99] border border-[#5A342C] text-amber-200 font-bold shadow-[0_6px_18px_rgba(0,0,0,0.45)] flex items-center justify-center gap-2 transition-all cursor-pointer touch-manipulation font-['Aikya','Poppins',sans-serif]`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 size={isFullscreen ? 15 : 17} className="text-amber-300 shrink-0" />
                <span>ফুল স্ক্রিন অফ</span>
              </>
            ) : (
              <>
                <Maximize2 size={17} className="text-amber-300 shrink-0" />
                <span>ফুল স্ক্রিন অন</span>
              </>
            )}
          </button>
        )}

        {shortcutSavedToast && (
          <div className="text-center text-xs font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 rounded-xl px-3 py-1.5">
            ম্যাচকুলেটর শর্টকাট ফোনের হোম স্ক্রিনে সেভ হয়েছে!
          </div>
        )}
      </div>

      {/* Mobile Shortcut Installation / Direct Launch Modal */}
      {showShortcutModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="আপনার ফোনে ম্যাচকুলেটর শর্টকাট সেভ করুন"
        >
          <div className="bg-[#181211] border border-[#7F2D25] rounded-2xl p-5 max-w-md w-full shadow-[0_20px_50px_rgba(0,0,0,0.85)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={ACTION_BUTTON_IMAGES.matchculatorIcon}
                  alt="ম্যাচকুলেটর"
                  className="w-9 h-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
                />
                <h3 className="text-sm sm:text-base font-extrabold text-[#FFF3D1] font-['Aikya','Poppins',sans-serif] truncate">
                  ফোনের হোম স্ক্রিনে ম্যাচকুলেটর সেভ করুন
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcutModal(false)}
                aria-label="বন্ধ করুন"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-gray-300 hover:text-white hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-amber-100/85 leading-relaxed">
              এই শর্টকাটটি ফোনে সেভ করলে আইকনে ক্লিক করলেই সরাসরি ম্যাচকুলেটর পেজ খুলে যাবে এবং সাথে সাথেই ক্যালকুলেটর ব্যবহার করতে পারবেন।
            </p>

            {isInstalled ? (
              <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-3 text-xs text-emerald-200 font-bold">
                আপনি এখন অ্যাপ / শর্টকাট মোডেই ম্যাচকুলেটর ব্যবহার করছেন।
              </div>
            ) : isIOS ? (
              <div className="bg-[#241A18] border border-[#5A302A] rounded-xl p-3.5 space-y-1.5 text-xs text-amber-50/90">
                <div className="font-bold text-amber-300">iPhone / iPad (Safari):</div>
                <p>১. ব্রাউজারের নিচের <strong>Share (↑)</strong> আইকনে ট্যাপ করুন।</p>
                <p>২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> চাপুন এবং <strong>Add</strong> করুন।</p>
              </div>
            ) : (
              <div className="bg-[#241A18] border border-[#5A302A] rounded-xl p-3.5 space-y-1.5 text-xs text-amber-50/90">
                <div className="font-bold text-amber-300">Android (Chrome / Edge):</div>
                <p>১. নিচের <strong>ব্রাউজারে খুলুন</strong> বাটনে ট্যাপ করে Chrome ব্রাউজারে এই পেজটি ওপেন করুন।</p>
                <p>২. Chrome-এর ডান উপরের <strong>⋮ মেনু</strong> থেকে <strong>Add to home screen</strong> অথবা <strong>Install app</strong> চাপুন।</p>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-amber-300/90 block">ম্যাচকুলেটর ডাইরেক্ট লিংক:</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={matchculatorDirectUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 bg-[#100C0B] border border-[#54322B] rounded-xl px-2.5 py-2 text-[11px] text-amber-200 select-all"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(matchculatorDirectUrl).catch(() => {});
                    setShortcutCopied(true);
                    setTimeout(() => setShortcutCopied(false), 2000);
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs px-3 py-2 rounded-xl shrink-0 inline-flex items-center gap-1 cursor-pointer"
                >
                  {shortcutCopied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{shortcutCopied ? 'কপিড' : 'কপি'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleShareDirectLink}
                  className="bg-[#2C201E] hover:bg-[#3A2A27] border border-[#6E3E35] text-amber-200 font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 size={14} /> শেয়ার করুন
                </button>
                <a
                  href={matchculatorDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#2C201E] hover:bg-[#3A2A27] border border-[#6E3E35] text-amber-200 font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5"
                >
                  <ExternalLink size={14} /> ব্রাউজারে খুলুন
                </a>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcutModal(false)}
                className="bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
              >
                ঠিক আছে
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
