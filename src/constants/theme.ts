/**
 * Tangerine E-Commerce Theme
 * Brand colors:
 *   Background  → #fffec5  (pastel lemon)
 *   Primary     → #fdb352  (warm amber / tangerine)
 *   Secondary   → #fdb352  (same amber, used for accents/highlights)
 */

import '@/global.css';
import { Platform } from 'react-native';

export const Colors = {
  light: {
    // text
    text:               '#2C2000',      // deep warm brown on lemon bg
    textSecondary:      '#7A6A40',      // muted warm-brown
    // surfaces
    background:         '#fffec5',      // pastel lemon — main bg
    backgroundElement:  '#fff8a0',      // slightly deeper lemon — hover / chips
    backgroundSelected: '#ffe97a',      // golden lemon — selected states
    card:               '#ffffff',      // white cards on lemon bg
    // brand
    primary:            '#fdb352',      // tangerine amber — buttons, icons, active tabs
    primaryDark:        '#e89535',      // pressed state
    primaryLight:       '#fdd08a',      // disabled / very light accent
    secondary:          '#fdb352',      // same amber for secondary actions
    accent:             '#ff8c00',      // deep orange for badges / sale tags
    // status
    success:            '#2ECC71',
    warning:            '#F39C12',
    danger:             '#E74C3C',
    info:               '#3498DB',
    // chrome
    border:             '#f0dc6e',      // slightly deeper lemon border
    inputBg:            '#fffff5',      // near-white tinted input
    shadow:             'rgba(253, 179, 82, 0.2)',
  },
  dark: {
    text:               '#f5f0d0',
    textSecondary:      '#b0a870',
    background:         '#1a1800',      // very dark lemon-tinted bg
    backgroundElement:  '#2a2500',
    backgroundSelected: '#3a3300',
    card:               '#252100',
    primary:            '#fdb352',
    primaryDark:        '#e89535',
    primaryLight:       '#fdd08a',
    secondary:          '#fdb352',
    accent:             '#ff8c00',
    success:            '#2ECC71',
    warning:            '#F39C12',
    danger:             '#E74C3C',
    info:               '#3498DB',
    border:             '#3a3500',
    inputBg:            '#2a2500',
    shadow:             'rgba(0, 0, 0, 0.4)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans:    'system-ui',
    serif:   'ui-serif',
    rounded: 'ui-rounded',
    mono:    'ui-monospace',
  },
  default: {
    sans:    'normal',
    serif:   'serif',
    rounded: 'normal',
    mono:    'monospace',
  },
  web: {
    sans:    'var(--font-display)',
    serif:   'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono:    'var(--font-mono)',
  },
});

export const Spacing = {
  half:  2,
  one:   4,
  two:   8,
  three: 16,
  four:  24,
  five:  32,
  six:   64,
} as const;

export const BorderRadius = {
  sm:   6,
  md:   12,
  lg:   16,
  xl:   24,
  full: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 1200;
