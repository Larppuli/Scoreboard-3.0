'use client';

import { type CSSProperties, type MouseEvent as ReactMouseEvent, useEffect, useRef, useState } from 'react';
import { Box, Group, Text } from '@mantine/core';
import { IconLock, IconNfc, IconWallet } from '@tabler/icons-react';
import { useDisclosure } from '@mantine/hooks';
import { BankrollSummaryProps } from '@/app/types';

const SILVER = '#e4e4e7';
const SILVER_DIM = '#8d8d94';
const BLOOD = '#c1121f';

const mono = { fontVariantNumeric: 'tabular-nums' } as const;

// Embossed look: light edge below, dark edge above
const EMBOSS: CSSProperties = {
  color: SILVER,
  textShadow: '0 1px 0 rgba(255,255,255,0.22), 0 -1px 0 rgba(0,0,0,0.9)',
};

const LABEL: CSSProperties = {
  fontSize: 10,
  fontWeight: 500,
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  color: SILVER_DIM,
};

// Shimmering molten-gold text (all-in mode)
const GOLD_TEXT: CSSProperties = {
  backgroundImage:
    'linear-gradient(100deg, #b8860b 20%, #fff6c9 40%, #ffd54a 50%, #fff6c9 60%, #b8860b 80%)',
  backgroundSize: '250% 100%',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  color: 'transparent',
  textShadow: 'none',
  display: 'inline-block',
  filter: 'drop-shadow(0 0 8px rgba(255,200,40,0.6))',
  animation: 'bk-textshine 2.4s linear infinite',
};

const MOODS = [
  { max: 0.1, text: 'Smug. Untouched. Boring.' },
  { max: 0.4, text: 'Sweating in a nice shirt' },
  { max: 0.7, text: '“Babe, it’s basically free money”' },
  { max: 1.01, text: 'Past the point of return. It smiles.' },
];

const STRIPE_TEXT =
  'WE KNOW WHERE YOU PARKED  ▪  YOUR LUCKY SOCKS HAVE BEEN NOTIFIED  ▪  THE HOUSE REMEMBERS 2019  ▪  IT BLINKED  ▪  ';

const STRIPE_TEXT_HAPPY =
  'ALL IN  ▪  WE ARE SO PROUD OF YOU  ▪  DO NOT CHECK THE ODDS  ▪  THE HOUSE LOVES YOU  ▪  NEVER LEAVE  ▪  ';

const BACK_CSS = `
@keyframes bk-blink { 0%, 91%, 100% { transform: scaleY(1); } 94% { transform: scaleY(0.05); } }
@keyframes bk-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes bk-sig-a { 0%, 84% { opacity: 1; } 86%, 96% { opacity: 0; } 98%, 100% { opacity: 1; } }
@keyframes bk-sig-b { 0%, 84% { opacity: 0; } 86%, 96% { opacity: 1; } 98%, 100% { opacity: 0; } }
@keyframes bk-twitch { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-1.5px); } 75% { transform: translateX(1.5px); } }
@keyframes bk-pulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
@keyframes bk-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes bk-flinch { 0% { transform: scale(1); } 30% { transform: scale(0.8, 0.45); } 100% { transform: scale(1); } }
@keyframes bk-shake { 0%, 100% { transform: translate(0, 0); } 20% { transform: translate(-4px, 2px); } 40% { transform: translate(4px, -3px); } 60% { transform: translate(-3px, -2px); } 80% { transform: translate(3px, 3px); } }
@keyframes bk-flash { from { opacity: 1; } to { opacity: 0; } }
@keyframes bk-stare { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
@keyframes bk-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes bk-glow { 0%, 100% { filter: drop-shadow(0 0 5px rgba(255,200,40,0.7)); } 50% { filter: drop-shadow(0 0 16px rgba(255,235,130,1)); } }
@keyframes bk-sheen { from { background-position: 130% 0; } to { background-position: -30% 0; } }
@keyframes bk-twinkle { 0% { transform: scale(0) rotate(0deg); opacity: 0; } 40% { transform: scale(1) rotate(45deg); opacity: 1; } 100% { transform: scale(0) rotate(90deg); opacity: 0; } }
@keyframes bk-spin3d { from { transform: perspective(200px) rotateY(0deg); } to { transform: perspective(200px) rotateY(720deg); } }
@keyframes bk-rainbow { from { filter: hue-rotate(0deg); } to { filter: hue-rotate(360deg); } }
@keyframes bk-zoom { 0%, 100% { transform: scale(1); } 40%, 60% { transform: scale(2.3); } }
@keyframes bk-fall { 0% { transform: translateY(-24px) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 100% { transform: translateY(300px) rotate(540deg); opacity: 0.9; } }
@keyframes bk-banner { 0% { opacity: 0; transform: scale(0.4) rotate(-6deg); } 15% { opacity: 1; transform: scale(1.15) rotate(2deg); } 25% { transform: scale(1) rotate(0deg); } 80% { opacity: 1; } 100% { opacity: 0; transform: scale(1.05); } }
@keyframes bk-flash-gold { from { opacity: 0.8; } to { opacity: 0; } }
@keyframes bk-edge { 0%, 100% { box-shadow: 0 18px 40px rgba(0,0,0,0.55), 0 0 18px rgba(255,190,40,0.35), inset 0 1px 0 rgba(255,255,255,0.12); } 50% { box-shadow: 0 18px 40px rgba(0,0,0,0.55), 0 0 48px rgba(255,225,110,0.85), inset 0 1px 0 rgba(255,255,255,0.3); } }
@keyframes bk-textshine { from { background-position: 150% 0; } to { background-position: -50% 0; } }
@keyframes bk-glitch { 0% { transform: translate(0, 0); } 20% { transform: translate(-3px, 1px) skewX(-8deg); } 40% { transform: translate(3px, -1px) skewX(8deg); } 60% { transform: translate(-2px, 0); } 80% { transform: translate(2px, 1px) skewX(-4deg); } 100% { transform: translate(0, 0); } }
@keyframes bk-cardspin { from { transform: perspective(900px) rotateY(0deg); } to { transform: perspective(900px) rotateY(360deg); } }
@media (prefers-reduced-motion: reduce) { .bk-anim { animation: none !important; } .bk-motion-only { display: none !important; } }
`;

// ---------------------------------------------------------------------------
// THE ALL-SEEING EYE: pyramid, sunburst, bloodshot eye that looks around.
// viewBox is 100 x 92; the eye sits at (50, 62), low in the triangle.
// ---------------------------------------------------------------------------
const EYE_CX = 50;
const EYE_CY = 62;
const EYE_PATH = 'M28 62 Q50 44 72 62 Q50 80 28 62 Z';
// Smiling eye: lower lid pushed up into a happy squint
const EYE_PATH_HAPPY = 'M28 64 Q50 42 72 64 Q50 72 28 64 Z';
const GOLD = '#ffd54a';
const GLYPHS = ['€', '♥', '★', '$'];

const RAYS = Array.from({ length: 24 }, (_, i) => {
  const a = (i * 15 * Math.PI) / 180;
  const long = i % 2 === 0;
  const r = long ? 72 : 54;
  return {
    x2: EYE_CX + Math.cos(a) * r,
    y2: EYE_CY + Math.sin(a) * r,
    long,
  };
});

type Spark = { id: number; x: number; y: number; s: number };

const starPath = (s: number) => {
  const k = s * 0.25;
  return `M0 ${-s} L${k} ${-k} L${s} 0 L${k} ${k} L0 ${s} L${-k} ${k} L${-s} 0 L${-k} ${-k} Z`;
};

// ---------------------------------------------------------------------------
// ALL-IN MODE: random events that fire at unpredictable moments
// ---------------------------------------------------------------------------
type FxKind = 'spin' | 'wink' | 'rainbow' | 'zoom' | 'coins' | 'burst' | 'cardspin' | 'quake' | 'glitch';
type Fx = {
  id: number;
  kind: FxKind;
  text?: string;
  coins?: { l: number; d: number; dur: number; s: number; ch: string }[];
};

const FX_KINDS: FxKind[] = ['spin', 'wink', 'rainbow', 'zoom', 'coins', 'burst', 'cardspin', 'quake', 'glitch'];
const FX_MS: Record<FxKind, number> = {
  spin: 1200,
  wink: 800,
  rainbow: 2200,
  zoom: 1000,
  coins: 3200,
  burst: 1800,
  cardspin: 1300,
  quake: 1200,
  glitch: 1100,
};
const BANNERS = [
  'ALL IN!',
  'THE EYE APPROVES',
  'WE BELIEVE IN YOU',
  'A LOCK. A REAL ONE.',
  'THE HOUSE THANKS YOU',
  'WOW.',
];

// What the Net Balance briefly claims to be during a glitch (front side only)
const GLITCHES = ['€∞.∞∞', '€777.77', '€1,000,000.00', '€???.??', '€69.42', '€13.13', '€ NO. NO. NO.'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

type IlluminatiEyeProps = {
  uid: string; // unique per instance so SVG ids don't collide
  look: { x: number; y: number };
  pupilFrac: number; // 0..1, share of the iris taken by the pupil
  glow: number; // 0..1
  spinSeconds?: number;
  happy?: boolean; // all-in mode: golden, smiling, symbols for pupils
  glyph?: string; // symbol shown in the pupil when happy
  sparks?: Spark[];
  wink?: boolean;
};

function IlluminatiEye({
  uid,
  look,
  pupilFrac,
  glow,
  spinSeconds = 80,
  happy = false,
  glyph = '€',
  sparks = [],
  wink = false,
}: IlluminatiEyeProps) {
  const irisR = 9;
  const eyePath = happy ? EYE_PATH_HAPPY : EYE_PATH;
  const baseY = happy ? 60.5 : EYE_CY;

  const glowColor = happy ? '255,205,60' : '193,18,31';
  const glowStyle: CSSProperties = {
    display: 'block',
    filter: `drop-shadow(0 0 ${3 + glow * 6}px rgba(${glowColor},${(0.4 + glow * 0.45).toFixed(2)}))`,
    animation: happy ? 'bk-glow 1.6s ease-in-out infinite' : undefined,
  };

  return (
    <svg
      viewBox="0 0 100 92"
      width="100%"
      height="100%"
      aria-hidden
      className="bk-anim"
      style={glowStyle}
    >
      <defs>
        <linearGradient id={`${uid}-tri`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={happy ? '#fff0a8' : '#34343a'} />
          <stop offset="1" stopColor={happy ? '#c58a0a' : '#09090a'} />
        </linearGradient>
        <radialGradient id={`${uid}-sclera`} cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor={happy ? '#ffffff' : '#f6eeee'} />
          <stop offset="0.55" stopColor={happy ? '#fff4d6' : '#e6d2d2'} />
          <stop offset="1" stopColor={happy ? '#e8c77a' : '#a87777'} />
        </radialGradient>
        <radialGradient id={`${uid}-iris`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={happy ? '#fff3a3' : BLOOD} />
          <stop offset="0.55" stopColor={happy ? '#f5b301' : '#8f0d18'} />
          <stop offset="1" stopColor={happy ? '#a56a00' : '#2a0306'} />
        </radialGradient>
        <clipPath id={`${uid}-clip`}>
          <path d={eyePath} />
        </clipPath>
      </defs>

      {/* Sunburst rays, slowly (or, when happy, quickly) rotating behind the pyramid */}
      <g
        className="bk-anim"
        style={{
          transformOrigin: `${EYE_CX}px ${EYE_CY}px`,
          animation: `bk-spin ${spinSeconds}s linear infinite`,
        }}
      >
        {RAYS.map((r, i) => (
          <line
            key={i}
            x1={EYE_CX}
            y1={EYE_CY}
            x2={r.x2}
            y2={r.y2}
            stroke={
              happy
                ? r.long
                  ? 'rgba(255,244,180,0.95)'
                  : 'rgba(255,200,60,0.85)'
                : r.long
                  ? 'rgba(228,228,231,0.5)'
                  : 'rgba(193,18,31,0.6)'
            }
            strokeWidth={r.long ? 1.1 : 0.8}
            strokeLinecap="round"
          />
        ))}
      </g>

      {/* Pyramid */}
      <polygon
        points="50,5 95,88 5,88"
        fill={`url(#${uid}-tri)`}
        stroke={happy ? '#fff6c9' : SILVER}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <polygon
        points="50,14 87,81 13,81"
        fill="none"
        stroke={happy ? 'rgba(255,255,255,0.7)' : 'rgba(228,228,231,0.28)'}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* The eye (blinks, winks) */}
      <g
        className="bk-anim"
        style={{
          transformOrigin: `${EYE_CX}px ${baseY}px`,
          animation: wink ? 'none' : 'bk-blink 5s ease-in-out infinite',
          transform: wink ? 'scaleY(0.08)' : undefined,
          transition: 'transform 120ms ease-out',
        }}
      >
        <path d={eyePath} fill={`url(#${uid}-sclera)`} />
        <g clipPath={`url(#${uid}-clip)`}>
          {/* bloodshot veins (the happy eye is well rested) */}
          {!happy && (
            <g stroke="rgba(170,20,20,0.65)" strokeWidth="0.6" fill="none" strokeLinecap="round">
              <path d="M28 62 Q36 60 43 62" />
              <path d="M72 62 Q64 60 57 62" />
              <path d="M33 56 L40 60" />
              <path d="M67 68 L60 64" />
              <path d="M36 69 L42 65" />
              <path d="M64 55 L58 59" />
            </g>
          )}
          {/* iris + pupil + glint: one group so it glides smoothly */}
          <g
            style={{
              transform: `translate(${look.x * 0.9}px, ${look.y * 0.5}px)`,
              transition: 'transform 90ms ease-out',
            }}
          >
            <circle cx={EYE_CX} cy={baseY} r={irisR} fill={`url(#${uid}-iris)`} />
            {happy ? (
              <>
                <circle cx={EYE_CX} cy={baseY} r={irisR * 0.82} fill="#1a0f00" />
                <text
                  x={EYE_CX}
                  y={baseY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="11"
                  fontWeight="800"
                  fill={glyph === '♥' ? '#ff4d6d' : GOLD}
                >
                  {glyph}
                </text>
              </>
            ) : (
              <circle
                cx={EYE_CX}
                cy={baseY}
                r={irisR * pupilFrac}
                fill="#000"
                style={{ transition: 'r 400ms ease' }}
              />
            )}
            <circle cx={EYE_CX - 3} cy={baseY - 3} r="1.5" fill="rgba(255,255,255,0.9)" />
          </g>
        </g>
        <path d={eyePath} fill="none" stroke="#000" strokeWidth="1.3" strokeLinejoin="round" />
      </g>

      {/* Twinkles at random spots */}
      {sparks.map((p) => (
        <g key={p.id} transform={`translate(${p.x} ${p.y})`}>
          <path
            d={starPath(p.s)}
            fill="#fffbe0"
            className="bk-anim bk-motion-only"
            style={{
              transformBox: 'fill-box',
              transformOrigin: 'center',
              animation: 'bk-twinkle 0.9s ease-out forwards',
              filter: 'drop-shadow(0 0 2px rgba(255,220,100,1))',
            }}
          />
        </g>
      ))}
    </svg>
  );
}

export function UserBalanceSheet({ balanceCents, lockedCents, user }: BankrollSummaryProps) {
  const [flipped, { toggle }] = useDisclosure(false);

  const totalCents = balanceCents + lockedCents;
  const balanceEuros = balanceCents / 100;
  const lockedEuros = lockedCents / 100;
  const totalEuros = totalCents / 100;

  const lockedRatio = totalCents > 0 ? lockedCents / totalCents : 0;
  // Zero liquid balance (everything is locked in bets): the whole card loses its mind, front AND back
  const allIn = balanceCents === 0;
  const mood = allIn
    ? 'ALL IN. The eye is thrilled.'
    : (MOODS.find((m) => lockedRatio < m.max) ?? MOODS[MOODS.length - 1]).text;

  const eyeRef = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const lastPointer = useRef(0);
  const [eyeClicks, setEyeClicks] = useState(0);
  const [flinch, setFlinch] = useState(0);
  const [takeover, setTakeover] = useState(false);
  const [fx, setFx] = useState<Fx | null>(null);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [glyph, setGlyph] = useState('€');
  const [cardSparks, setCardSparks] = useState<Spark[]>([]);
  const flippedRef = useRef(false);
  flippedRef.current = flipped;

  // ALL-IN MODE (balance is 0): runs on BOTH sides of the card. Random twinkles, random
  // pupil symbols, and random "events" that fire at unpredictable moments.
  useEffect(() => {
    if (!allIn) {
      setFx(null);
      setSparks([]);
      setCardSparks([]);
      return;
    }
    let alive = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (alive) fn();
      }, ms);
      timers.add(id);
    };

    let last: FxKind | '' = '';
    const fire = () => {
      let kind = pick(FX_KINDS);
      // never the same event twice in a row; the glitch only makes sense on the front
      while (kind === last || (kind === 'glitch' && flippedRef.current)) kind = pick(FX_KINDS);
      last = kind;
      const id = Date.now();
      const next: Fx = { id, kind };
      if (kind === 'burst') next.text = pick(BANNERS);
      if (kind === 'glitch') next.text = pick(GLITCHES);
      if (kind === 'coins') {
        next.coins = Array.from({ length: 18 }, () => ({
          l: Math.random() * 96,
          d: Math.random() * 1.2,
          dur: 1.4 + Math.random() * 1.2,
          s: 12 + Math.random() * 14,
          ch: pick(GLYPHS),
        }));
      }
      setFx(next);
      later(() => setFx((f) => (f && f.id === id ? null : f)), FX_MS[kind]);
      later(fire, 2000 + Math.random() * 6000);
    };
    later(fire, 900 + Math.random() * 1400);

    // twinkles inside the eye's SVG
    const spawn = () => {
      const id = Math.random();
      const sp: Spark = { id, x: 8 + Math.random() * 84, y: 10 + Math.random() * 76, s: 3 + Math.random() * 5 };
      setSparks((prev) => [...prev.slice(-7), sp]);
      later(() => setSparks((prev) => prev.filter((q) => q.id !== id)), 900);
      later(spawn, 150 + Math.random() * 450);
    };
    spawn();

    // twinkles across the whole card (x / y are percentages)
    const spawnCard = () => {
      const id = Math.random();
      const sp: Spark = { id, x: 3 + Math.random() * 94, y: 4 + Math.random() * 92, s: 8 + Math.random() * 14 };
      setCardSparks((prev) => [...prev.slice(-12), sp]);
      later(() => setCardSparks((prev) => prev.filter((q) => q.id !== id)), 900);
      later(spawnCard, 120 + Math.random() * 330);
    };
    spawnCard();

    const swap = () => {
      setGlyph(pick(GLYPHS));
      later(swap, 1500 + Math.random() * 2500);
    };
    later(swap, 1500);

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      setFx(null);
      setSparks([]);
      setCardSparks([]);
    };
  }, [allIn]);

  // Eye-level events
  const fxAnim =
    fx?.kind === 'spin' ? 'bk-spin3d 1.1s ease-in-out' : fx?.kind === 'zoom' ? 'bk-zoom 1s ease-in-out' : undefined;
  // Card-level events (whole card, both sides)
  const fxCard =
    fx?.kind === 'rainbow'
      ? 'bk-rainbow 2.2s linear'
      : fx?.kind === 'cardspin'
        ? 'bk-cardspin 1.2s ease-in-out'
        : fx?.kind === 'quake'
          ? 'bk-shake 0.4s linear 3'
          : undefined;

  const onEyeClick = (e: ReactMouseEvent) => {
    e.stopPropagation();
    setFlinch((f) => f + 1);
    const n = eyeClicks + 1;
    if (n >= 13) {
      setTakeover(true);
      setEyeClicks(0);
    } else {
      setEyeClicks(n);
    }
  };

  useEffect(() => {
    if (!takeover) return;
    const id = setTimeout(() => setTakeover(false), 8000);
    return () => clearTimeout(id);
  }, [takeover]);

  useEffect(() => {
    if (!flipped) {
      setTakeover(false);
      setEyeClicks(0);
    }
  }, [flipped]);

  useEffect(() => {
    if (!flipped && !allIn) return;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (Date.now() - lastPointer.current > 1500) {
        setLook({ x: (Math.random() * 2 - 1) * 10, y: (Math.random() * 2 - 1) * 3.5 });
      }
      t = setTimeout(tick, Math.random() < 0.3 ? 120 + Math.random() * 200 : 400 + Math.random() * 1800);
    };
    tick();
    return () => clearTimeout(t);
  }, [flipped, allIn]);

  useEffect(() => {
    if (!flipped) return;
    const onMove = (e: PointerEvent) => {
      const el = eyeRef.current;
      if (!el) return;
      lastPointer.current = Date.now();
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const a = Math.atan2(dy, dx);
      const d = Math.min(1, Math.hypot(dx, dy) / 160);
      setLook({ x: Math.cos(a) * d * 10, y: Math.sin(a) * d * 3.5 });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [flipped]);

  // Pupil share of the iris: grows with locked ratio and with every poke
  const pupilFrac = Math.min(0.8, (6 + lockedRatio * 7 + eyeClicks * 0.6) / 20);

  // Layers shared by both faces of the card in all-in mode
  const fxLayers = allIn ? (
    <>
      {/* holographic foil that slides across and cycles through every colour */}
      <Box
        aria-hidden
        className="bk-anim"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          mixBlendMode: 'screen',
          opacity: 0.5,
          backgroundImage:
            'linear-gradient(115deg, rgba(255,60,160,0.28), rgba(255,210,60,0.28), rgba(60,255,200,0.28), rgba(90,120,255,0.28), rgba(255,60,160,0.28))',
          backgroundSize: '300% 100%',
          backgroundRepeat: 'no-repeat',
          animation: 'bk-sheen 5s linear infinite, bk-rainbow 7s linear infinite',
        }}
      />

      {/* golden sheen sweeping across */}
      <Box
        aria-hidden
        className="bk-anim"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          mixBlendMode: 'screen',
          backgroundImage:
            'linear-gradient(105deg, transparent 42%, rgba(255,236,160,0.28) 50%, transparent 58%)',
          backgroundSize: '250% 100%',
          backgroundRepeat: 'no-repeat',
          animation: 'bk-sheen 3.2s ease-in-out infinite',
        }}
      />

      {/* random twinkles all over the card */}
      {cardSparks.map((p) => (
        <Box
          key={p.id}
          aria-hidden
          className="bk-anim bk-motion-only"
          style={{
            position: 'absolute',
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.s,
            height: p.s,
            marginLeft: -p.s / 2,
            marginTop: -p.s / 2,
            pointerEvents: 'none',
            zIndex: 3,
            animation: 'bk-twinkle 0.9s ease-out forwards',
            filter: 'drop-shadow(0 0 3px rgba(255,220,100,1))',
          }}
        >
          <svg viewBox="-10 -10 20 20" width="100%" height="100%">
            <path d={starPath(10)} fill="#fffbe0" />
          </svg>
        </Box>
      ))}

      {/* random event: raining symbols */}
      {fx?.kind === 'coins' &&
        fx.coins?.map((c, i) => (
          <span
            key={`${fx.id}-${i}`}
            aria-hidden
            className="bk-anim bk-motion-only"
            style={{
              position: 'absolute',
              top: 0,
              left: `${c.l}%`,
              fontSize: c.s,
              color: c.ch === '♥' ? '#ff4d6d' : GOLD,
              textShadow: '0 0 8px rgba(255,200,40,0.9)',
              pointerEvents: 'none',
              zIndex: 4,
              animation: `bk-fall ${c.dur}s linear ${c.d}s both`,
            }}
          >
            {c.ch}
          </span>
        ))}

      {/* random event: golden flash + a random proclamation */}
      {fx?.kind === 'burst' && (
        <Box
          key={fx.id}
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 4,
            pointerEvents: 'none',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Box
            className="bk-anim bk-motion-only"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'radial-gradient(circle, rgba(255,230,140,0.9), rgba(255,180,0,0) 70%)',
              animation: 'bk-flash-gold 0.7s ease-out forwards',
            }}
          />
          <Text
            className="bk-anim"
            style={{
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: '0.1em',
              color: '#ffe58a',
              textShadow: '0 0 14px rgba(255,200,40,0.95), 0 2px 0 #000',
              whiteSpace: 'nowrap',
              textAlign: 'center',
              animation: 'bk-banner 1.8s ease-in-out both',
            }}
          >
            {fx.text}
          </Text>
        </Box>
      )}
    </>
  ) : null;

  const rows = [
    {
      key: 'available',
      icon: <IconWallet size={14} color={SILVER} />,
      label: 'Liquid Balance',
      amount: balanceEuros,
      color: SILVER,
    },
    {
      key: 'locked',
      icon: <IconLock size={14} color={SILVER_DIM} />,
      label: 'Locked in Bets',
      amount: lockedEuros,
      color: SILVER_DIM,
    },
  ];

  const cardFaceStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    borderRadius: 18,
    padding: '24px',
    boxSizing: 'border-box',
    backfaceVisibility: 'hidden',
    WebkitBackfaceVisibility: 'hidden',
    border: '1px solid rgba(255,255,255,0.09)',
    background: [
      'radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 55%)',
      'repeating-linear-gradient(115deg, rgba(255,255,255,0.018) 0 1px, rgba(0,0,0,0) 1px 4px)',
      'linear-gradient(135deg, #202022 0%, #0b0b0c 48%, #19191b 100%)',
    ].join(', '),
    boxShadow:
      '0 18px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.8)',
    overflow: 'hidden',
    cursor: 'pointer',
    isolation: 'isolate',
    ...(allIn
      ? {
          border: '1px solid rgba(255,213,74,0.65)',
          boxShadow:
            '0 18px 40px rgba(0,0,0,0.55), 0 0 28px rgba(255,190,40,0.5), inset 0 1px 0 rgba(255,255,255,0.25)',
          animation: 'bk-edge 2s ease-in-out infinite',
        }
      : {}),
  };

  return (
    <Box
      mt={20}
      mb="lg"
      className="bk-anim"
      style={{
        width: '100%',
        maxWidth: 420,
        aspectRatio: '1.586 / 1',
        minHeight: 230,
        margin: '20px auto 16px',
        perspective: '1000px',
        animation: fxCard,
      }}
      onClick={toggle}
    >
      <style>{BACK_CSS}</style>
      <Box
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          transition: 'transform 0.6s cubic-bezier(0.4, 0.2, 0.2, 1)',
          transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          borderRadius: 18,
        }}
      >
        {/* ================= FRONT SIDE ================= */}
        <Box className="bk-anim" style={cardFaceStyle}>
          {/* ALL-IN: a giant, happy all-seeing eye watching from behind the numbers */}
          {allIn && (
            <Box
              aria-hidden
              className="bk-anim"
              style={{
                position: 'absolute',
                right: -36,
                top: '50%',
                marginTop: -90,
                width: 196,
                height: 180,
                opacity: 0.34,
                pointerEvents: 'none',
                zIndex: -1,
                animation: fxAnim ?? 'bk-stare 3.2s ease-in-out infinite',
              }}
            >
              <IlluminatiEye
                uid="fr"
                look={look}
                pupilFrac={0.7}
                glow={1}
                spinSeconds={22}
                happy
                glyph={glyph}
                sparks={sparks}
                wink={fx?.kind === 'wink'}
              />
            </Box>
          )}
          {fxLayers}

          <Group justify="space-between" align="flex-start" wrap="nowrap">
            <Text
              style={{
                ...(allIn ? GOLD_TEXT : EMBOSS),
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
              }}
            >
              Bankroll
            </Text>
            <IconNfc size={26} color={allIn ? GOLD : SILVER_DIM} stroke={1.4} />
          </Group>

          <Box>
            <Box
              mb={14}
              className="bk-anim"
              style={{
                animation: allIn ? 'bk-glow 1.6s ease-in-out infinite' : undefined,
                width: 42,
                height: 32,
                borderRadius: 6,
                background:
                  'linear-gradient(135deg, #f1f1f3 0%, #a4a4aa 45%, #dcdce0 70%, #8b8b92 100%)',
                boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.6)',
                backgroundImage:
                  'linear-gradient(90deg, transparent 32%, rgba(0,0,0,0.28) 32% 33%, transparent 33% 66%, rgba(0,0,0,0.28) 66% 67%, transparent 67%), linear-gradient(0deg, transparent 47%, rgba(0,0,0,0.28) 47% 53%, transparent 53%), linear-gradient(135deg, #f1f1f3 0%, #a4a4aa 45%, #dcdce0 70%, #8b8b92 100%)',
              }}
            />
            <Text style={LABEL}>{allIn ? 'Net Balance · ALL IN' : 'Net Balance'}</Text>
            <Text
              mt={2}
              fw={600}
              className="bk-anim"
              style={{
                ...(allIn ? GOLD_TEXT : EMBOSS),
                ...mono,
                fontSize: 30,
                lineHeight: 1.15,
                letterSpacing: '0.06em',
                animation:
                  fx?.kind === 'glitch'
                    ? 'bk-glitch 0.35s steps(2) infinite, bk-textshine 2.4s linear infinite'
                    : allIn
                      ? GOLD_TEXT.animation
                      : undefined,
              }}
            >
              {fx?.kind === 'glitch' && fx.text ? fx.text : `€${totalEuros.toFixed(2)}`}
            </Text>
          </Box>

          <Group justify="space-between" align="flex-end" wrap="nowrap" gap="md">
            <Group gap={24} wrap="nowrap" align="flex-end">
              {rows.map((r) => (
                <Box key={r.key} style={{ minWidth: 0 }}>
                  <Group gap={5} wrap="nowrap" mb={2}>
                    {r.icon}
                    <Text style={{ ...LABEL, fontSize: 9 }} truncate>
                      {r.label}
                    </Text>
                  </Group>
                  <Text
                    fw={600}
                    style={{
                      ...mono,
                      fontSize: 14,
                      letterSpacing: '0.05em',
                      color: allIn ? '#ffe58a' : r.color,
                      textShadow: EMBOSS.textShadow,
                    }}
                  >
                    €{r.amount.toFixed(2)}
                  </Text>
                </Box>
              ))}
            </Group>

            <Text
              style={{
                ...EMBOSS,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '0.2em',
              }}
            >
              EUR
            </Text>
          </Group>

          {totalCents > 0 && (
            <Box
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 3,
                display: 'flex',
              }}
            >
              <Box
                style={{
                  width: `${(balanceCents / totalCents) * 100}%`,
                  backgroundColor: SILVER,
                  transition: 'width 300ms ease',
                }}
              />
              <Box
                style={{
                  width: `${(lockedCents / totalCents) * 100}%`,
                  backgroundColor: allIn ? GOLD : '#4a4a50',
                  transition: 'width 300ms ease',
                }}
              />
            </Box>
          )}
        </Box>

        {/* ================= BACK SIDE ================= */}
        <Box
          className="bk-anim"
          style={{
            ...cardFaceStyle,
            transform: 'rotateY(180deg)',
            padding: '18px 24px',
          }}
        >
          <Box
            aria-hidden
            className="bk-anim"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background: allIn
                ? 'radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(255,190,40,0.22) 100%)'
                : `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(150,10,20,${(
                    0.08 +
                    lockedRatio * 0.4
                  ).toFixed(2)}) 100%)`,
              animation: allIn || lockedRatio > 0.4 ? 'bk-pulse 2.4s ease-in-out infinite' : undefined,
            }}
          />

          {/* Top: Header + The All-Seeing Eye */}
          <Group justify="space-between" align="center" wrap="nowrap">
            <Text
              style={{
                ...EMBOSS,
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
              }}
            >
              Terms
            </Text>

            <Box
              key={flinch}
              className="bk-anim"
              onClick={onEyeClick}
              style={{
                width: 46,
                height: 42,
                flexShrink: 0,
                cursor: 'pointer',
                zIndex: 2,
                animation: flinch > 0 ? 'bk-flinch 220ms ease-out' : undefined,
              }}
            >
              <Box ref={eyeRef} className="bk-anim" style={{ width: '100%', height: '100%', animation: fxAnim }}>
                <IlluminatiEye
                  uid="sm"
                  look={look}
                  pupilFrac={pupilFrac}
                  glow={allIn ? 1 : lockedRatio}
                  spinSeconds={allIn ? 12 : 80}
                  happy={allIn}
                  glyph={glyph}
                  sparks={sparks}
                  wink={fx?.kind === 'wink'}
                />
              </Box>
            </Box>
          </Group>

          {/* Magnetic Stripe Marquee */}
          <Box
            aria-hidden
            style={{
              width: 'calc(100% + 48px)',
              marginLeft: -24,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              overflow: 'hidden',
              background: 'linear-gradient(180deg, #181818 0%, #050505 60%, #0f0f0f 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            <Box
              className="bk-anim"
              style={{
                display: 'flex',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                animation: 'bk-scroll 24s linear infinite',
              }}
            >
              {[0, 1].map((i) => (
                <span
                  key={i}
                  style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 9,
                    letterSpacing: '0.3em',
                    color: allIn ? 'rgba(255,213,74,0.85)' : 'rgba(200,60,60,0.6)',
                  }}
                >
                  {allIn ? STRIPE_TEXT_HAPPY : STRIPE_TEXT}
                </span>
              ))}
            </Box>
          </Box>

          {/* Signature panel + CVV */}
          <Group gap={8} wrap="nowrap" align="stretch">
            <Box
              style={{
                flex: 1,
                minWidth: 0,
                height: 34,
                borderRadius: 3,
                position: 'relative',
                overflow: 'hidden',
                background: 'repeating-linear-gradient(135deg, #f3f3f1 0 6px, #e6e6e3 6px 12px)',
              }}
            >
              <Text
                className="bk-anim"
                style={{
                  position: 'absolute',
                  left: 10,
                  bottom: 6,
                  fontFamily: "'Segoe Script', 'Bradley Hand', 'Brush Script MT', cursive",
                  fontSize: 16,
                  color: '#23233a',
                  transform: 'rotate(-3deg)',
                  whiteSpace: 'nowrap',
                  animation: 'bk-sig-a 7s linear infinite',
                }}
              >
                {user.displayName}
              </Text>
              <Text
                className="bk-anim"
                style={{
                  position: 'absolute',
                  left: 10,
                  bottom: 6,
                  fontFamily: "'Segoe Script', 'Bradley Hand', 'Brush Script MT', cursive",
                  fontSize: 15,
                  color: allIn ? '#8a6100' : '#8f0d18',
                  transform: 'rotate(-3deg)',
                  whiteSpace: 'nowrap',
                  opacity: 0,
                  animation: 'bk-sig-b 7s linear infinite',
                }}
              >
                {allIn ? 'Best Customer Ever' : 'Property of The House'}
              </Text>
            </Box>
            <Box
              style={{
                position: 'relative',
                width: 54,
                borderRadius: 3,
                backgroundColor: '#f3f3f1',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Text
                className="bk-anim"
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  fontStyle: 'italic',
                  color: '#111',
                  letterSpacing: '0.04em',
                  animation: 'bk-sig-a 7s linear infinite',
                }}
              >
                NFA
              </Text>
              <Text
                className="bk-anim"
                style={{
                  position: 'absolute',
                  fontSize: 13,
                  fontWeight: 800,
                  fontStyle: 'italic',
                  color: allIn ? '#8a6100' : '#8f0d18',
                  letterSpacing: '0.04em',
                  opacity: 0,
                  animation: 'bk-sig-b 7s linear infinite',
                }}
              >
                {allIn ? '€€€' : 'RUN'}
              </Text>
            </Box>
          </Group>

          {/* Gut-feeling meter */}
          <Box>
            <Group justify="space-between" wrap="nowrap" mb={5}>
              <Text style={{ ...LABEL, fontSize: 8 }}>Gut-feeling meter</Text>
              <Text style={{ ...EMBOSS, fontSize: 10, fontWeight: 600, letterSpacing: '0.04em' }}>
                {mood}
              </Text>
            </Group>
            <Box
              style={{
                position: 'relative',
                height: 5,
                borderRadius: 3,
                background: 'linear-gradient(90deg, #3a3a3e 0%, #8d8d94 55%, #e4e4e7 100%)',
              }}
            >
              <Box
                className="bk-anim"
                style={{
                  position: 'absolute',
                  top: -3,
                  left: `${Math.min(100, Math.max(0, lockedRatio * 100))}%`,
                  width: 3,
                  height: 11,
                  marginLeft: -1.5,
                  borderRadius: 2,
                  backgroundColor: '#fff',
                  boxShadow: '0 0 6px rgba(255,255,255,0.7)',
                  transition: 'left 400ms ease',
                  animation:
                    lockedRatio > 0.1
                      ? `bk-twitch ${Math.max(0.12, 0.9 - lockedRatio).toFixed(2)}s linear infinite`
                      : undefined,
                }}
              />
            </Box>
          </Box>

          {/* Bottom Network label */}
          <Group justify="space-between" align="flex-end" wrap="nowrap">
            <Text style={{ ...EMBOSS, fontSize: 11, fontWeight: 700, letterSpacing: '0.1em' }} truncate>
              POIKAINBET VIP SECURE
            </Text>
          </Group>

          {fxLayers}

          {/* ===== 13 POKES TAKEOVER OVERLAY ===== */}
          {takeover && (
            <Box
              className="bk-anim"
              onClick={(e: ReactMouseEvent) => {
                e.stopPropagation();
                setTakeover(false);
              }}
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 5,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                textAlign: 'center',
                background: 'radial-gradient(ellipse at center, #1a0204 0%, #000 70%), #000',
                animation: 'bk-shake 0.5s linear',
              }}
            >
              <Box
                aria-hidden
                className="bk-anim"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: '#fff',
                  pointerEvents: 'none',
                  animation: 'bk-flash 0.6s ease-out forwards',
                }}
              />

              {/* giant all-seeing eye, rays spinning faster */}
              <Box
                className="bk-anim"
                style={{
                  width: 124,
                  height: 114,
                  animation: 'bk-stare 1.6s ease-in-out infinite',
                }}
              >
                <IlluminatiEye uid="lg" look={look} pupilFrac={0.7} glow={1} spinSeconds={14} happy={allIn} glyph={glyph} sparks={sparks} />
              </Box>

              {[
                { t: 'THIRTEEN.', s: { fontSize: 18, fontWeight: 800, letterSpacing: '0.3em', color: BLOOD }, d: 0.7 },
                { t: 'It has filed a report with the house.', s: { fontSize: 10, color: SILVER }, d: 1.8 },
                { t: `Welcome to the lodge. Dues: €${totalEuros.toFixed(2)}.`, s: { fontSize: 10, color: SILVER }, d: 3.0 },
                { t: '(you may stop now)', s: { fontSize: 8, color: '#6b6b72' }, d: 4.4 },
              ].map((l) => (
                <Text
                  key={l.t}
                  className="bk-anim"
                  style={{
                    ...l.s,
                    lineHeight: 1.1,
                    animation: `bk-fade 0.6s ease ${l.d}s both`,
                  }}
                >
                  {l.t}
                </Text>
              ))}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}