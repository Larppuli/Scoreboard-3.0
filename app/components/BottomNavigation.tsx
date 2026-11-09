'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Box, Text, UnstyledButton, useComputedColorScheme } from '@mantine/core';
import {
  IconDashboard,
  IconChartBar,
  IconPlus,
  IconCoinEuro,
  IconUser,
} from '@tabler/icons-react';

const items = [
  { label: 'Dashboard', icon: IconDashboard, path: '/dashboard' },
  { label: 'Stats', icon: IconChartBar, path: '/stats' },
  { label: 'New', icon: IconPlus, path: '/new' },
  { label: 'Bets', icon: IconCoinEuro, path: '/bets' },
  { label: 'Profile', icon: IconUser, path: '/profile' },
];

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const ACTIVE_WEIGHT = 2.4;

export function BottomNav() {
  const pathname = usePathname();
  const scheme = useComputedColorScheme('light');
  const isDark = scheme === 'dark';

  // Hide the navigation bar on auth pages
  if (pathname === '/login' || pathname === '/register') {
    return null;
  }

  const activeIndex = items.findIndex(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`)
  );

  // Flex weights, so the glass pill can be positioned with the same maths as the items
  const weights = items.map((_, i) => (i === activeIndex ? ACTIVE_WEIGHT : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  const offset = activeIndex > 0 ? weights.slice(0, activeIndex).reduce((a, b) => a + b, 0) : 0;

  /* ---------- Liquid glass tokens ---------- */
  const glass = {
    background: isDark
      ? 'linear-gradient(135deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.05) 100%)'
      : 'linear-gradient(135deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.26) 100%)',
    shadow: isDark
      ? '0 20px 44px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -10px 18px rgba(255,255,255,0.03)'
      : '0 16px 36px rgba(20,21,28,0.16), 0 2px 8px rgba(20,21,28,0.08), inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -10px 18px rgba(255,255,255,0.18)',
    pillBg: isDark
      ? 'linear-gradient(180deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.10) 100%)'
      : 'linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.58) 100%)',
    pillShadow: isDark
      ? '0 6px 18px rgba(0,0,0,0.35), inset 0 1px 1px rgba(255,255,255,0.5), inset 0 -2px 4px rgba(255,255,255,0.08)'
      : '0 6px 16px rgba(20,21,28,0.14), inset 0 1px 1px rgba(255,255,255,1), inset 0 -2px 4px rgba(20,21,28,0.05)',
    inactive: isDark ? 'rgba(255,255,255,0.66)' : 'rgba(20,21,28,0.58)',
    active: isDark ? '#ffffff' : '#14151c',
  };

  return (
    <Box
      component="nav"
      aria-label="Main navigation"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 14px',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
        pointerEvents: 'none',
      }}
    >
      <style>{`
        .gn-inner { transition: transform 220ms ${EASE}; }
        .gn-item:active .gn-inner { transform: scale(0.88); }
        @media (hover: hover) {
          .gn-item:hover .gn-inner { transform: scale(1.06); }
          .gn-item:active .gn-inner { transform: scale(0.9); }
        }
        @media (prefers-reduced-motion: reduce) {
          .gn-item, .gn-pill, .gn-label, .gn-inner { transition: none !important; }
        }
      `}</style>

      <Box
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'stretch',
          width: '100%',
          maxWidth: 480,
          height: 72,
          padding: 8,
          borderRadius: 40,
          pointerEvents: 'auto',
          background: glass.background,
          WebkitBackdropFilter: 'blur(24px) saturate(190%) brightness(1.06)',
          backdropFilter: 'blur(24px) saturate(190%) brightness(1.06)',
          boxShadow: glass.shadow,
        }}
      >
        {/* Specular highlight across the top of the glass */}
        <Box
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            pointerEvents: 'none',
            background: isDark
              ? 'radial-gradient(120% 90% at 20% 0%, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 55%)'
              : 'radial-gradient(120% 90% at 20% 0%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 55%)',
          }}
        />

        {/* Gradient edge ring (bright on opposite corners, like light catching glass) */}
        <Box
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            padding: 1,
            pointerEvents: 'none',
            background: isDark
              ? 'linear-gradient(150deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.06) 35%, rgba(255,255,255,0.06) 65%, rgba(255,255,255,0.32) 100%)'
              : 'linear-gradient(150deg, rgba(255,255,255,1) 0%, rgba(255,255,255,0.25) 35%, rgba(255,255,255,0.25) 65%, rgba(255,255,255,0.9) 100%)',
            WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
            WebkitMaskComposite: 'xor',
            mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)',
          }}
        />

        {/* Track: items and the sliding glass pill share this coordinate space */}
        <Box style={{ position: 'relative', display: 'flex', flex: 1, minWidth: 0 }}>
          {/* Sliding liquid pill */}
          <Box
            aria-hidden
            className="gn-pill"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${(offset / total) * 100}%`,
              width: `${(ACTIVE_WEIGHT / total) * 100}%`,
              opacity: activeIndex >= 0 ? 1 : 0,
              pointerEvents: 'none',
              transition: `left 420ms ${EASE}, width 420ms ${EASE}, opacity 200ms ease`,
            }}
          >
            <Box
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 28,
                background: glass.pillBg,
                boxShadow: glass.pillShadow,
                WebkitBackdropFilter: 'blur(10px) saturate(170%)',
                backdropFilter: 'blur(10px) saturate(170%)',
              }}
            />
          </Box>

          {items.map((item, index) => {
            const Icon = item.icon;
            const isActive = index === activeIndex;

            return (
              <UnstyledButton
                key={item.path}
                component={Link}
                href={item.path}
                prefetch
                className="gn-item"
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  flex: `${weights[index]} 1 0`,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 28,
                  color: isActive ? glass.active : glass.inactive,
                  transition: `flex-grow 420ms ${EASE}, color 260ms ease`,
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <span
                  className="gn-inner"
                  style={{ display: 'flex', alignItems: 'center', gap: 7, overflow: 'hidden' }}
                >
                  <Icon size={25} stroke={isActive ? 2.2 : 1.7} style={{ flexShrink: 0 }} />
                  <Text
                    component="span"
                    className="gn-label"
                    fz={13}
                    fw={650}
                    lh={1}
                    style={{
                      maxWidth: isActive ? 80 : 0,
                      opacity: isActive ? 1 : 0,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      transition: `max-width 420ms ${EASE}, opacity 240ms ease`,
                    }}
                  >
                    {item.label}
                  </Text>
                </span>
              </UnstyledButton>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}