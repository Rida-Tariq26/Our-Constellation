import type { CSSProperties } from 'react';
import type { ThemeOverrides } from '../config/constellation.config';

/**
 * Map config `theme` overrides onto CSS custom properties applied at the root
 * container so each customer order can adjust colors cleanly from one file.
 */
export function buildThemeStyle(theme?: ThemeOverrides): CSSProperties {
  if (!theme) return {};
  const vars: Record<string, string> = {};
  if (theme.skyTop) vars['--sky-top'] = theme.skyTop;
  if (theme.skyMid) vars['--sky-mid'] = theme.skyMid;
  if (theme.skyBottom) vars['--sky-bottom'] = theme.skyBottom;
  if (theme.horizonGlow) vars['--horizon-glow'] = theme.horizonGlow;
  if (theme.accentGold) vars['--accent-gold'] = theme.accentGold;
  if (theme.accentSoft) vars['--accent-soft'] = theme.accentSoft;
  if (theme.starCore) vars['--star-core'] = theme.starCore;
  if (theme.textPrimary) vars['--text-primary'] = theme.textPrimary;
  if (theme.textMuted) vars['--text-muted'] = theme.textMuted;
  if (theme.cardBg) vars['--card-bg'] = theme.cardBg;
  if (theme.cardBorder) vars['--card-border'] = theme.cardBorder;
  return vars as CSSProperties;
}
