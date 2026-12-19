import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useLayoutEffect, type ReactNode } from 'react';
import { directionOf } from '@/i18n';
import { isNative } from '@/services/platform';
import { useSettings } from '@/stores/settings';
import './fonts.css';
import './design.css';
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const { language, theme, palette } = useSettings();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = directionOf(language);
    const system = matchMedia('(prefers-color-scheme: dark)');
    function sync() {
      const mode = theme === 'system' ? (system.matches ? 'dark' : 'light') : theme;
      root.dataset.mode = mode;
      root.dataset.palette = palette;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--paper').trim());
      if (isNative)
        void SystemBars.setStyle({
          style: mode === 'light' || mode === 'parchment' ? SystemBarsStyle.Light : SystemBarsStyle.Dark,
        }).catch(() => undefined);
    }
    sync();
    system.addEventListener('change', sync);
    return () => system.removeEventListener('change', sync);
  }, [language, theme, palette]);
  return children;
}
