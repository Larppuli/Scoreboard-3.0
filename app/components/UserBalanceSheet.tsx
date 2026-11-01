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

const MOODS = [
  { max: 0.1, text: 'Smug. Untouched. Boring.' },
  { max: 0.4, text: 'Sweating in a nice shirt' },
  { max: 0.7, text: '“Babe, it’s basically free money”' },
  { max: 1.01, text: 'Past the point of return. It smiles.' },
];

const STRIPE_TEXT =
  'WE KNOW WHERE YOU PARKED  ▪  YOUR LUCKY SOCKS HAVE BEEN NOTIFIED  ▪  THE HOUSE REMEMBERS 2019  ▪  IT BLINKED  ▪  ';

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
@media (prefers-reduced-motion: reduce) { .bk-anim { animation: none !important; } }
`;

const VEINS = [
  'linear-gradient(18deg, transparent 44%, rgba(170,20,20,0.55) 45% 46%, transparent 47%)',
  'linear-gradient(-22deg, transparent 50%, rgba(170,20,20,0.5) 51% 52%, transparent 53%)',
  'linear-gradient(160deg, transparent 38%, rgba(170,20,20,0.45) 39% 40%, transparent 41%)',
  'linear-gradient(-150deg, transparent 56%, rgba(170,20,20,0.45) 57% 58%, transparent 59%)',
  'radial-gradient(ellipse at 50% 50%, #f6eeee 0%, #e6d2d2 55%, #a87777 100%)',
].join(', ');

export function UserBalanceSheet({ balanceCents, lockedCents, user }: BankrollSummaryProps) {
  const [flipped, { toggle }] = useDisclosure(false);

  const totalCents = balanceCents + lockedCents;
  const balanceEuros = balanceCents / 100;
  const lockedEuros = lockedCents / 100;
  const totalEuros = totalCents / 100;

  const lockedRatio = totalCents > 0 ? lockedCents / totalCents : 0;
  const mood = (MOODS.find((m) => lockedRatio < m.max) ?? MOODS[MOODS.length - 1]).text;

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
    if (!flipped) return;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (Date.now() - lastPointer.current > 1500) {
        setLook({ x: (Math.random() * 2 - 1) * 10, y: (Math.random() * 2 - 1) * 3.5 });
      }
      t = setTimeout(tick, Math.random() < 0.3 ? 120 + Math.random() * 200 : 400 + Math.random() * 1800);
    };
    tick();
    return () => clearTimeout(t);
  }, [flipped]);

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

  const pupilSize = Math.min(16, 6 + lockedRatio * 7 + eyeClicks * 0.6);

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
        {/* ================= FRONT SIDE ================= */}
        <Box style={cardFaceStyle}>
          <Group justify="space-between" align="flex-start" wrap="nowrap">
            <Text
              style={{
                ...EMBOSS,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
              }}
            >
              Bankroll
            </Text>
            <IconNfc size={26} color={SILVER_DIM} stroke={1.4} />
          </Group>

          <Box>
            <Box
              mb={14}
              style={{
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
            <Text style={LABEL}>Net Balance</Text>
            <Text
              mt={2}
              fw={600}
              style={{ ...EMBOSS, ...mono, fontSize: 30, lineHeight: 1.15, letterSpacing: '0.06em' }}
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
                      color: r.color,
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
                  backgroundColor: '#4a4a50',
                  transition: 'width 300ms ease',
                }}
              />
            </Box>
          )}
        </Box>

        {/* ================= BACK SIDE ================= */}
        <Box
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
              background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(150,10,20,${(
                0.08 +
                lockedRatio * 0.4
              ).toFixed(2)}) 100%)`,
              animation: lockedRatio > 0.4 ? 'bk-pulse 2.4s ease-in-out infinite' : undefined,
            }}
          />

          {/* Top: Header + The Eye */}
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
                height: 28,
                flexShrink: 0,
                cursor: 'pointer',
                zIndex: 2,
                animation: flinch > 0 ? 'bk-flinch 220ms ease-out' : undefined,
              }}
            >
              <Box
                ref={eyeRef}
                className="bk-anim"
                aria-hidden
                style={{
                  position: 'relative',
                  width: 46,
                  height: 28,
                  flexShrink: 0,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  background: VEINS,
                  boxShadow: `0 0 0 1px rgba(0,0,0,0.6), 0 0 ${
                    8 + lockedRatio * 14
                  }px rgba(193,18,31,${(0.35 + lockedRatio * 0.4).toFixed(2)}), inset 0 0 8px rgba(0,0,0,0.55)`,
                  animation: 'bk-blink 5s ease-in-out infinite',
                }}
              >
                <Box
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: 20,
                    height: 20,
                    marginLeft: -10,
                    marginTop: -10,
                    borderRadius: '50%',
                    transform: `translate(${look.x}px, ${look.y}px)`,
                    transition: 'transform 90ms ease-out',
                    background: `radial-gradient(circle, #000 0 30%, ${BLOOD} 32%, #7a0b13 66%, #2a0306 100%)`,
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Box
                    style={{
                      width: pupilSize,
                      height: pupilSize,
                      borderRadius: '50%',
                      background: '#000',
                      transition: 'width 400ms ease, height 400ms ease',
                    }}
                  />
                  <Box
                    style={{
                      position: 'absolute',
                      top: 4,
                      left: 5,
                      width: 3,
                      height: 3,
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.9)',
                    }}
                  />
                </Box>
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
                    color: 'rgba(200,60,60,0.6)',
                  }}
                >
                  {STRIPE_TEXT}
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
                gap: 8,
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

              <Box
                aria-hidden
                className="bk-anim"
                style={{
                  position: 'relative',
                  width: 130,
                  height: 74,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  background: VEINS,
                  boxShadow: `0 0 0 2px #000, 0 0 36px rgba(193,18,31,0.85), inset 0 0 18px rgba(0,0,0,0.6)`,
                  animation: 'bk-stare 1.6s ease-in-out infinite',
                }}
              >
                <Box
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: 58,
                    height: 58,
                    marginLeft: -29,
                    marginTop: -29,
                    borderRadius: '50%',
                    transform: `translate(${look.x - 3.2}px, ${look.y + 3}px)`,
                    transition: 'transform 120ms ease-out',
                    background: `radial-gradient(circle, #000 0 30%, ${BLOOD} 32%, #7a0b13 66%, #2a0306 100%)`,
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Box style={{ width: 40, height: 40, borderRadius: '50%', background: '#000' }} />
                  <Box
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 13,
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.9)',
                    }}
                  />
                </Box>
              </Box>

              {[
                { t: 'THIRTEEN.', s: { fontSize: 18, fontWeight: 800, letterSpacing: '0.3em', color: BLOOD }, d: 0.7 },
                { t: 'It has filed a report with the house.', s: { fontSize: 10, color: SILVER }, d: 1.8 },
                { t: `€${totalEuros.toFixed(2)} noted. Lovingly.`, s: { fontSize: 10, color: SILVER }, d: 3.0 },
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