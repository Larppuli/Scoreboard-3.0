'use client';

import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Box, Group, Text } from '@mantine/core';
import { IconLock, IconNfc, IconWallet } from '@tabler/icons-react';
import { useDisclosure } from '@mantine/hooks';
import { BankrollSummaryProps } from '@/app/types';

const SILVER = '#e4e4e7';
const SILVER_DIM = '#8d8d94';
const BLOOD = '#c1121f';

const mono = { fontVariantNumeric: 'tabular-nums' } as const;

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

const MOODS = [
  { max: 0.1, text: 'Smug. Untouched. Boring.' },
  { max: 0.4, text: 'Sweating in a nice shirt' },
  { max: 0.7, text: '“Babe, it’s basically free money”' },
  { max: 1.01, text: 'Past the point of return. It smiles.' },
];

const JACKPOT_MESSAGES = [
  'THE UNIVERSE HAS CHOSEN YOU',
  'FINANCIAL GENIUS DETECTED',
  '100% COMMITMENT. 0% LIQUIDITY.',
  'THE PROPHECY IS FULFILLED',
  'YOUR BANK ACCOUNT HAS ASCENDED',
  'ABSOLUTELY NOTHING CAN GO WRONG',
  'THE HOUSE IS SCARED OF YOU',
  'MONEY IS TEMPORARY. GLORY IS FOREVER.',
  'YOUR LAST BRAIN CELL HAS WON',
  'THE COUNCIL APPROVES THIS DECISION',
  'LIQUIDITY IS FOR THE WEAK',
  'SOMEONE CALL THE FINANCIAL AUTHORITIES',
];

const STRIPE_TEXT =
  'WE KNOW WHERE YOU PARKED  ▪  YOUR LUCKY SOCKS HAVE BEEN NOTIFIED  ▪  THE HOUSE REMEMBERS 2019  ▪  IT BLINKED  ▪  ';

const BACK_CSS = `
@keyframes bk-blink {
  0%, 91%, 100% { transform: scaleY(1); }
  94% { transform: scaleY(0.05); }
}
@keyframes bk-scroll {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}
@keyframes bk-sig-a {
  0%, 84% { opacity: 1; }
  86%, 96% { opacity: 0; }
  98%, 100% { opacity: 1; }
}
@keyframes bk-sig-b {
  0%, 84% { opacity: 0; }
  86%, 96% { opacity: 1; }
  98%, 100% { opacity: 0; }
}
@keyframes bk-twitch {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-1.5px); }
  75% { transform: translateX(1.5px); }
}
@keyframes bk-pulse {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
}
@keyframes bk-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes bk-flinch {
  0% { transform: scale(1); }
  30% { transform: scale(0.8, 0.45); }
  100% { transform: scale(1); }
}
@keyframes bk-shake {
  0%, 100% { transform: translate(0, 0); }
  20% { transform: translate(-4px, 2px); }
  40% { transform: translate(4px, -3px); }
  60% { transform: translate(-3px, -2px); }
  80% { transform: translate(3px, 3px); }
}
@keyframes bk-flash {
  from { opacity: 1; }
  to { opacity: 0; }
}
@keyframes bk-stare {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}
@keyframes bk-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* JACKPOT ANIMATIONS */

@keyframes bk-gold-glow {
  0%, 100% {
    box-shadow:
      0 0 15px rgba(255, 205, 0, 0.45),
      0 0 35px rgba(255, 165, 0, 0.25),
      inset 0 0 20px rgba(255, 255, 255, 0.2);
  }
  50% {
    box-shadow:
      0 0 30px rgba(255, 240, 100, 0.95),
      0 0 65px rgba(255, 170, 0, 0.7),
      0 0 100px rgba(255, 120, 0, 0.35),
      inset 0 0 35px rgba(255, 255, 255, 0.5);
  }
}

@keyframes bk-gold-shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

@keyframes bk-confetti {
  0% {
    transform: translateY(-40px) rotate(0deg) scale(0.4);
    opacity: 0;
  }
  15% { opacity: 1; }
  85% { opacity: 1; }
  100% {
    transform: translateY(270px) rotate(720deg) scale(1.2);
    opacity: 0;
  }
}

@keyframes bk-gold-flash {
  0%, 100% { opacity: 0; }
  8% { opacity: 0.85; }
  15% { opacity: 0; }
  50% { opacity: 0; }
  55% { opacity: 0.5; }
  65% { opacity: 0; }
}

@keyframes bk-jackpot-bounce {
  0%, 100% { transform: scale(1) rotate(0deg); }
  30% { transform: scale(1.12) rotate(-3deg); }
  65% { transform: scale(0.96) rotate(2deg); }
}

@keyframes bk-jackpot-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes bk-jackpot-text {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}

@keyframes bk-jackpot-wave {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
}

.bk-jackpot-face {
  animation: bk-gold-glow 2s ease-in-out infinite;
}

.bk-gold-text {
  background: linear-gradient(
    90deg,
    #fff7a8 0%,
    #fff 20%,
    #ffcf32 40%,
    #fff 60%,
    #fff1a0 80%,
    #fff7a8 100%
  );
  background-size: 200% auto;
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
  animation: bk-gold-shimmer 2.5s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .bk-anim,
  .bk-jackpot-face,
  .bk-gold-text {
    animation: none !important;
  }
}
`;

// ---------------------------------------------------------------------------
// ALL-SEEING EYE
// ---------------------------------------------------------------------------

const EYE_CX = 50;
const EYE_CY = 62;
const EYE_PATH = 'M28 62 Q50 44 72 62 Q50 80 28 62 Z';

const RAYS = Array.from({ length: 24 }, (_, i) => {
  const a = (i * 15 * Math.PI) / 180;
  const long = i % 2 === 0;
  const r = long ? 72 : 54;

  return {
    x2: EYE_CX + Math.cos(a) * r,
    y2: EYE_CY + Math.sin(a) * r,
    stroke: long ? 'rgba(228,228,231,0.5)' : 'rgba(193,18,31,0.6)',
    w: long ? 1.1 : 0.8,
  };
});

type IlluminatiEyeProps = {
  uid: string;
  look: { x: number; y: number };
  pupilFrac: number;
  glow: number;
  spinSeconds?: number;
};

function IlluminatiEye({
  uid,
  look,
  pupilFrac,
  glow,
  spinSeconds = 80,
}: IlluminatiEyeProps) {
  const irisR = 9;
  const ix = EYE_CX + look.x * 0.9;
  const iy = EYE_CY + look.y * 0.5;

  return (
    <svg
      viewBox="0 0 100 92"
      width="100%"
      height="100%"
      aria-hidden
      style={{
        display: 'block',
        filter: `drop-shadow(0 0 ${3 + glow * 6}px rgba(193,18,31,${(
          0.4 + glow * 0.45
        ).toFixed(2)}))`,
      }}
    >
      <defs>
        <linearGradient id={`${uid}-tri`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#34343a" />
          <stop offset="1" stopColor="#09090a" />
        </linearGradient>

        <radialGradient id={`${uid}-sclera`}>
          <stop offset="0" stopColor="#f6eeee" />
          <stop offset="0.55" stopColor="#e6d2d2" />
          <stop offset="1" stopColor="#a87777" />
        </radialGradient>

        <radialGradient id={`${uid}-iris`}>
          <stop offset="0" stopColor={BLOOD} />
          <stop offset="0.55" stopColor="#8f0d18" />
          <stop offset="1" stopColor="#2a0306" />
        </radialGradient>

        <clipPath id={`${uid}-clip`}>
          <path d={EYE_PATH} />
        </clipPath>
      </defs>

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
            stroke={r.stroke}
            strokeWidth={r.w}
            strokeLinecap="round"
          />
        ))}
      </g>

      <polygon
        points="50,5 95,88 5,88"
        fill={`url(#${uid}-tri)`}
        stroke={SILVER}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      <polygon
        points="50,14 87,81 13,81"
        fill="none"
        stroke="rgba(228,228,231,0.28)"
        strokeWidth="0.9"
      />

      <g
        className="bk-anim"
        style={{
          transformOrigin: `${EYE_CX}px ${EYE_CY}px`,
          animation: 'bk-blink 5s ease-in-out infinite',
        }}
      >
        <path d={EYE_PATH} fill={`url(#${uid}-sclera)`} />

        <g clipPath={`url(#${uid}-clip)`}>
          <g
            stroke="rgba(170,20,20,0.65)"
            strokeWidth="0.6"
            fill="none"
          >
            <path d="M28 62 Q36 60 43 62" />
            <path d="M72 62 Q64 60 57 62" />
            <path d="M33 56 L40 60" />
            <path d="M67 68 L60 64" />
            <path d="M36 69 L42 65" />
            <path d="M64 55 L58 59" />
          </g>

          <circle
            cx={ix}
            cy={iy}
            r={irisR}
            fill={`url(#${uid}-iris)`}
            style={{ transition: 'cx 90ms ease-out, cy 90ms ease-out' }}
          />

          <circle
            cx={ix}
            cy={iy}
            r={irisR * pupilFrac}
            fill="#000"
            style={{
              transition: 'cx 90ms ease-out, cy 90ms ease-out, r 400ms ease',
            }}
          />

          <circle
            cx={ix - 3}
            cy={iy - 3}
            r="1.5"
            fill="rgba(255,255,255,0.9)"
          />
        </g>

        <path
          d={EYE_PATH}
          fill="none"
          stroke="#000"
          strokeWidth="1.3"
        />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// JACKPOT CONFETTI
// ---------------------------------------------------------------------------

const CONFETTI = Array.from({ length: 32 }, (_, i) => ({
  id: i,
  left: `${((i * 47 + 13) % 100)}%`,
  top: `${((i * 29) % 100)}%`,
  delay: `${-(i % 11) * 0.45}s`,
  duration: `${2.5 + (i % 7) * 0.45}s`,
  size: 10 + (i % 5) * 4,
  symbol: ['💰', '✨', '⭐', '🪙', '🎉', '💎', '🌈', '🥂'][i % 8],
}));

// ---------------------------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------------------------

export function UserBalanceSheet({
  balanceCents,
  lockedCents,
  user,
}: BankrollSummaryProps) {
  const [flipped, { toggle }] = useDisclosure(false);

  const totalCents = balanceCents + lockedCents;
  const balanceEuros = balanceCents / 100;
  const lockedEuros = lockedCents / 100;
  const totalEuros = totalCents / 100;

  const lockedRatio =
    totalCents > 0 ? lockedCents / totalCents : 0;

  // JACKPOT CONDITION: exactly zero available and positive locked balance.
  const isAllIn = balanceCents === 0 && lockedCents > 0;

  const mood = (
    MOODS.find((m) => lockedRatio < m.max) ?? MOODS[MOODS.length - 1]
  ).text;

  // Jackpot message changes unpredictably.
  const [jackpotMessage, setJackpotMessage] = useState(
    JACKPOT_MESSAGES[0]
  );

  useEffect(() => {
    if (!isAllIn) return;

    const changeMessage = () => {
      setJackpotMessage((previous) => {
        const available = JACKPOT_MESSAGES.filter(
          (message) => message !== previous
        );

        return available[Math.floor(Math.random() * available.length)];
      });
    };

    changeMessage();

    const interval = window.setInterval(changeMessage, 2400);

    return () => window.clearInterval(interval);
  }, [isAllIn]);

  // Creepy eye interactions.
  const eyeRef = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const lastPointer = useRef(0);
  const [eyeClicks, setEyeClicks] = useState(0);
  const [flinch, setFlinch] = useState(0);
  const [takeover, setTakeover] = useState(false);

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

    const id = window.setTimeout(() => setTakeover(false), 8000);

    return () => window.clearTimeout(id);
  }, [takeover]);

  useEffect(() => {
    if (!flipped || isAllIn) {
      setTakeover(false);
      setEyeClicks(0);
    }
  }, [flipped, isAllIn]);

  // Eye follows pointer.
  useEffect(() => {
    if (!flipped || isAllIn) return;

    const onMove = (e: PointerEvent) => {
      const el = eyeRef.current;
      if (!el) return;

      lastPointer.current = Date.now();

      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);

      const a = Math.atan2(dy, dx);
      const d = Math.min(1, Math.hypot(dx, dy) / 160);

      setLook({
        x: Math.cos(a) * d * 10,
        y: Math.sin(a) * d * 3.5,
      });
    };

    window.addEventListener('pointermove', onMove);

    return () => window.removeEventListener('pointermove', onMove);
  }, [flipped, isAllIn]);

  const pupilFrac = Math.min(
    0.8,
    (6 + lockedRatio * 7 + eyeClicks * 0.6) / 20
  );

  const rows = [
    {
      key: 'available',
      icon: <IconWallet size={14} color={isAllIn ? '#fff5b0' : SILVER} />,
      label: 'Liquid Balance',
      amount: balanceEuros,
      color: isAllIn ? '#fff5b0' : SILVER,
    },
    {
      key: 'locked',
      icon: <IconLock size={14} color={isAllIn ? '#fff5b0' : SILVER_DIM} />,
      label: 'Locked in Bets',
      amount: lockedEuros,
      color: isAllIn ? '#fff5b0' : SILVER_DIM,
    },
  ];

  // Shared card face styling.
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
  };

  const jackpotFaceStyle: CSSProperties = {
    border: '1px solid rgba(255,240,150,0.95)',
    background: `
      radial-gradient(ellipse at 50% 0%, rgba(255,255,220,0.8), transparent 65%),
      linear-gradient(135deg,
        #fff5ad 0%,
        #f9c52c 20%,
        #fff9d6 42%,
        #e99a00 65%,
        #fff1a0 85%,
        #ffc928 100%)
    `,
    boxShadow:
      '0 0 35px rgba(255,200,0,0.7), inset 0 0 35px rgba(255,255,255,0.6)',
  };

  return (
    <Box
      mt={20}
      mb="lg"
      style={{
        width: '100%',
        maxWidth: 420,
        aspectRatio: '1.586 / 1',
        minHeight: 230,
        margin: '20px auto 16px',
        perspective: '1000px',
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
        {/* =====================================================
            FRONT SIDE
        ===================================================== */}

        <Box
          className={isAllIn ? 'bk-jackpot-face' : undefined}
          style={{
            ...cardFaceStyle,
            ...(isAllIn ? jackpotFaceStyle : {}),
          }}
        >
          {/* Golden shimmer overlay */}
          {isAllIn && (
            <Box
              aria-hidden
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                background:
                  'linear-gradient(115deg, transparent 25%, rgba(255,255,255,0.65) 48%, transparent 65%)',
                backgroundSize: '250% 100%',
                animation: 'bk-gold-shimmer 3s linear infinite',
              }}
            />
          )}

          <Group justify="space-between" align="flex-start" wrap="nowrap">
            <Text
              style={{
                ...(isAllIn
                  ? {
                      color: '#fff8cf',
                      textShadow: '0 2px 8px rgba(130,70,0,0.5)',
                    }
                  : EMBOSS),
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
              }}
            >
              Bankroll
            </Text>

            <IconNfc
              size={26}
              color={isAllIn ? '#fff8cf' : SILVER_DIM}
              stroke={1.4}
            />
          </Group>

          <Box style={{ position: 'relative' }}>
            <Box
              mb={14}
              style={{
                width: 42,
                height: 32,
                borderRadius: 6,
                background: isAllIn
                  ? 'linear-gradient(135deg, #fff8bd, #e7a800, #fff3a0, #c17b00)'
                  : 'linear-gradient(135deg, #f1f1f3 0%, #a4a4aa 45%, #dcdce0 70%, #8b8b92 100%)',
                boxShadow: isAllIn
                  ? '0 0 18px rgba(255,230,90,0.9)'
                  : 'inset 0 0 0 1px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.6)',
                backgroundImage: isAllIn
                  ? 'linear-gradient(90deg, transparent 32%, rgba(0,0,0,0.2) 32% 33%, transparent 33% 66%, rgba(0,0,0,0.2) 66% 67%, transparent 67%), linear-gradient(0deg, transparent 47%, rgba(0,0,0,0.2) 47% 53%, transparent 53%), linear-gradient(135deg, #fff8bd, #e7a800, #fff3a0)'
                  : 'linear-gradient(90deg, transparent 32%, rgba(0,0,0,0.28) 32% 33%, transparent 33% 66%, rgba(0,0,0,0.28) 66% 67%, transparent 67%), linear-gradient(0deg, transparent 47%, rgba(0,0,0,0.28) 47% 53%, transparent 53%), linear-gradient(135deg, #f1f1f3 0%, #a4a4aa 45%, #dcdce0 70%, #8b8b92 100%)',
              }}
            />

            <Text
              style={{
                ...LABEL,
                color: isAllIn ? '#fff8cf' : SILVER_DIM,
              }}
            >
              Net Balance
            </Text>

            <Text
              mt={2}
              fw={700}
              style={{
                ...(isAllIn
                  ? {
                      color: '#fff',
                      textShadow: '0 2px 12px rgba(130,70,0,0.8)',
                    }
                  : EMBOSS),
                ...mono,
                fontSize: 30,
                lineHeight: 1.15,
                letterSpacing: '0.06em',
              }}
            >
              €{totalEuros.toFixed(2)}
            </Text>
          </Box>

          <Group justify="space-between" align="flex-end" wrap="nowrap" gap="md">
            <Group gap={24} wrap="nowrap" align="flex-end">
              {rows.map((r) => (
                <Box key={r.key} style={{ minWidth: 0 }}>
                  <Group gap={5} wrap="nowrap" mb={2}>
                    {r.icon}
                    <Text
                      style={{
                        ...LABEL,
                        fontSize: 9,
                        color: isAllIn ? '#fff5b0' : SILVER_DIM,
                      }}
                      truncate
                    >
                      {r.label}
                    </Text>
                  </Group>

                  <Text
                    fw={700}
                    style={{
                      ...mono,
                      fontSize: 14,
                      letterSpacing: '0.05em',
                      color: r.color,
                      textShadow: isAllIn
                        ? '0 1px 8px rgba(120,70,0,0.65)'
                        : EMBOSS.textShadow,
                    }}
                  >
                    €{r.amount.toFixed(2)}
                  </Text>
                </Box>
              ))}
            </Group>

            <Text
              style={{
                ...(isAllIn ? { color: '#fff8cf' } : EMBOSS),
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
                height: isAllIn ? 5 : 3,
                display: 'flex',
                background: isAllIn ? '#fff0a0' : undefined,
                boxShadow: isAllIn
                  ? '0 0 18px rgba(255,230,80,0.9)'
                  : undefined,
              }}
            >
              <Box
                style={{
                  width: `${(balanceCents / totalCents) * 100}%`,
                  backgroundColor: isAllIn ? '#fff8d0' : SILVER,
                  transition: 'width 300ms ease',
                }}
              />
              <Box
                style={{
                  width: `${(lockedCents / totalCents) * 100}%`,
                  backgroundColor: isAllIn ? '#ffbf00' : '#4a4a50',
                  transition: 'width 300ms ease',
                }}
              />
            </Box>
          )}
        </Box>

        {/* =====================================================
            BACK SIDE
        ===================================================== */}

        <Box
          className={isAllIn ? 'bk-jackpot-face' : undefined}
          style={{
            ...cardFaceStyle,
            transform: 'rotateY(180deg)',
            padding: isAllIn ? '15px 21px' : '18px 24px',
            ...(isAllIn ? jackpotFaceStyle : {}),
          }}
        >
          {isAllIn ? (
            <>
              <Box
                aria-hidden
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.75), transparent 65%)',
                }}
              />

              <Box
                aria-hidden
                className="bk-anim"
                style={{
                  position: 'absolute',
                  width: 280,
                  height: 280,
                  left: '50%',
                  top: '50%',
                  marginLeft: -140,
                  marginTop: -140,
                  borderRadius: '50%',
                  pointerEvents: 'none',
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(255,255,255,0.3) 0deg 5deg, transparent 5deg 15deg)',
                  animation: 'bk-jackpot-spin 35s linear infinite',
                  maskImage:
                    'radial-gradient(circle, transparent 20%, black 75%)',
                  WebkitMaskImage:
                    'radial-gradient(circle, transparent 20%, black 75%)',
                }}
              />

              {CONFETTI.map((particle) => (
                <Box
                  key={particle.id}
                  aria-hidden
                  style={{
                    position: 'absolute',
                    zIndex: 2,
                    left: particle.left,
                    top: particle.top,
                    fontSize: particle.size,
                    pointerEvents: 'none',
                    animation: `bk-confetti ${particle.duration} ${particle.delay} infinite ease-in`,
                  }}
                >
                  {particle.symbol}
                </Box>
              ))}

              <Group
                justify="space-between"
                align="center"
                wrap="nowrap"
                style={{ position: 'relative', zIndex: 3 }}
              >
                <Box>
                  <Text
                    style={{
                      fontSize: 8,
                      fontWeight: 900,
                      color: '#865300',
                      letterSpacing: '0.2em',
                    }}
                  >
                    POIKAINBET PRESENTS
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: 1000,
                      color: '#754600',
                      letterSpacing: '0.12em',
                    }}
                  >
                    THE GOLDEN JACKPOT
                  </Text>
                </Box>

                <Text style={{ fontSize: 25 }}>👑</Text>
              </Group>

              <Box
                style={{
                  textAlign: 'center',
                  position: 'relative',
                  zIndex: 3,
                }}
              >
                <Text
                  className="bk-gold-text"
                  style={{
                    fontSize: 35,
                    lineHeight: 1,
                    fontWeight: 1000,
                    letterSpacing: '-0.04em',
                    textShadow: '0 3px 12px rgba(150,80,0,0.3)',
                  }}
                >
                  ALL IN!
                </Text>

                <Text
                  mt={5}
                  style={{
                    fontSize: 9,
                    color: '#744500',
                    fontWeight: 900,
                    letterSpacing: '0.2em',
                  }}
                >
                  NO TURNING BACK NOW
                </Text>
              </Box>

              <Box
                style={{
                  position: 'relative',
                  zIndex: 3,
                  textAlign: 'center',
                  background: 'rgba(255,255,255,0.48)',
                  border: '1px solid rgba(255,255,255,0.75)',
                  borderRadius: 8,
                  padding: '7px 8px',
                  boxShadow: '0 3px 12px rgba(120,70,0,0.12)',
                }}
              >
                <Text
                  key={jackpotMessage}
                  style={{
                    fontSize: 9,
                    fontWeight: 1000,
                    color: '#754000',
                    letterSpacing: '0.07em',
                    animation: 'bk-jackpot-bounce 0.7s ease',
                  }}
                >
                  {jackpotMessage}
                </Text>
              </Box>

              <Group
                justify="space-between"
                align="center"
                wrap="nowrap"
                style={{ position: 'relative', zIndex: 3 }}
              >
                <Box>
                  <Text
                    style={{
                      fontSize: 7,
                      fontWeight: 900,
                      color: '#8a5700',
                      letterSpacing: '0.15em',
                    }}
                  >
                    TOTAL AMOUNT AT STAKE
                  </Text>

                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: 1000,
                      color: '#754500',
                      ...mono,
                    }}
                  >
                    €{lockedEuros.toFixed(2)}
                  </Text>
                </Box>

                <Box
                  style={{
                    fontSize: 30,
                    animation: 'bk-jackpot-wave 1.2s ease-in-out infinite',
                  }}
                >
                  🤑
                </Box>
              </Group>

              <Box
                style={{
                  position: 'relative',
                  zIndex: 3,
                  borderTop: '1px solid rgba(120,70,0,0.2)',
                  paddingTop: 5,
                }}
              >
                <Group justify="space-between" align="center">
                  <Text
                    style={{
                      fontSize: 7,
                      fontWeight: 1000,
                      color: '#865300',
                      letterSpacing: '0.12em',
                    }}
                  >
                    CERTIFIED ABSOLUTE MADNESS
                  </Text>

                  <Text style={{ fontSize: 12 }}>🌈✨</Text>
                </Group>
              </Box>

              <Box
                aria-hidden
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 4,
                  pointerEvents: 'none',
                  background: '#fff',
                  animation: 'bk-gold-flash 5s infinite',
                }}
              />

              <Box
                aria-hidden
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 1,
                  pointerEvents: 'none',
                  background:
                    'linear-gradient(115deg, transparent 15%, rgba(255,255,255,0.55) 45%, transparent 70%)',
                  backgroundSize: '250% 100%',
                  animation: 'bk-gold-shimmer 3s linear infinite',
                }}
              />
            </>
          ) : (
            <>
              <Box
                aria-hidden
                className="bk-anim"
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(150,10,20,${(
                    0.08 +
                    lockedRatio * 0.4
                  ).toFixed(2)}) 100%)`,
                  animation:
                    lockedRatio > 0.4
                      ? 'bk-pulse 2.4s ease-in-out infinite'
                      : undefined,
                }}
              />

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
                  <Box
                    ref={eyeRef}
                    style={{
                      width: '100%',
                      height: '100%',
                    }}
                  >
                    <IlluminatiEye
                      uid="card-eye"
                      look={look}
                      pupilFrac={pupilFrac}
                      glow={lockedRatio}
                    />
                  </Box>
                </Box>
              </Group>

              <Box
                aria-hidden
                style={{
                  width: 'calc(100% + 48px)',
                  marginLeft: -24,
                  height: 34,
                  display: 'flex',
                  alignItems: 'center',
                  overflow: 'hidden',
                  background:
                    'linear-gradient(180deg, #181818 0%, #050505 60%, #0f0f0f 100%)',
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
                        color: 'rgba(200,60,60,0.6)',
                      }}
                    >
                      {STRIPE_TEXT}
                    </span>
                  ))}
                </Box>
              </Box>

              <Group gap={8} wrap="nowrap" align="stretch">
                <Box
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 34,
                    borderRadius: 3,
                    position: 'relative',
                    overflow: 'hidden',
                    background:
                      'repeating-linear-gradient(135deg, #f3f3f1 0 6px, #e6e6e3 6px 12px)',
                  }}
                >
                  <Text
                    className="bk-anim"
                    style={{
                      position: 'absolute',
                      left: 10,
                      bottom: 6,
                      fontFamily:
                        "'Segoe Script', 'Bradley Hand', 'Brush Script MT', cursive",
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
                      fontFamily:
                        "'Segoe Script', 'Bradley Hand', 'Brush Script MT', cursive",
                      fontSize: 15,
                      color: '#8f0d18',
                      transform: 'rotate(-3deg)',
                      whiteSpace: 'nowrap',
                      opacity: 0,
                      animation: 'bk-sig-b 7s linear infinite',
                    }}
                  >
                    Property of The House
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
                      color: '#8f0d18',
                      letterSpacing: '0.04em',
                      opacity: 0,
                      animation: 'bk-sig-b 7s linear infinite',
                    }}
                  >
                    RUN
                  </Text>
                </Box>
              </Group>

              <Box>
                <Group justify="space-between" wrap="nowrap" mb={5}>
                  <Text style={{ ...LABEL, fontSize: 8 }}>Gut-feeling meter</Text>
                  <Text
                    style={{
                      ...EMBOSS,
                      fontSize: 10,
                      fontWeight: 600,
                      letterSpacing: '0.04em',
                    }}
                  >
                    {mood}
                  </Text>
                </Group>
                <Box
                  style={{
                    position: 'relative',
                    height: 5,
                    borderRadius: 3,
                    background:
                      'linear-gradient(90deg, #3a3a3e 0%, #8d8d94 55%, #e4e4e7 100%)',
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
                          ? `bk-twitch ${Math.max(
                              0.12,
                              0.9 - lockedRatio
                            ).toFixed(2)}s linear infinite`
                          : undefined,
                    }}
                  />
                </Box>
              </Box>

              <Group justify="space-between" align="flex-end" wrap="nowrap">
                <Text
                  style={{
                    ...EMBOSS,
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                  }}
                  truncate
                >
                  POIKAINBET VIP SECURE
                </Text>
              </Group>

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
                    gap: 8,
                    textAlign: 'center',
                    background:
                      'radial-gradient(ellipse at center, #1a0204 0%, #000 70%), #000',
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

                  <Box
                    style={{
                      width: 110,
                      height: 100,
                    }}
                  >
                    <IlluminatiEye
                      uid="takeover-eye"
                      look={look}
                      pupilFrac={pupilFrac}
                      glow={1}
                      spinSeconds={20}
                    />
                  </Box>

                  {[
                    {
                      t: 'THIRTEEN.',
                      s: {
                        fontSize: 18,
                        fontWeight: 800,
                        letterSpacing: '0.3em',
                        color: BLOOD,
                      },
                      d: 0.7,
                    },
                    {
                      t: 'It has filed a report with the house.',
                      s: { fontSize: 10, color: SILVER },
                      d: 1.8,
                    },
                    {
                      t: `€${totalEuros.toFixed(2)} noted. Lovingly.`,
                      s: { fontSize: 10, color: SILVER },
                      d: 3.0,
                    },
                    {
                      t: '(you may stop now)',
                      s: { fontSize: 8, color: '#6b6b72' },
                      d: 4.4,
                    },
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
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}