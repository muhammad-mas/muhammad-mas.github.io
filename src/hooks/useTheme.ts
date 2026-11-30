import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';
}

/** Follows the OS theme until the visitor picks one; the pick is remembered. */
export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(() => savedTheme() ?? systemTheme());
  // The theme the page is heading to, so quick repeated clicks each flip it even
  // while an earlier crossfade hasn't rendered yet.
  const target = useRef(theme);
  useEffect(() => {
    target.current = theme;
  }, []);

  useEffect(() => {
    if (savedTheme()) return;
    const media = window.matchMedia?.(DARK_QUERY);
    if (!media) return;
    const onChange = () => setTheme(media.matches ? 'dark' : 'light');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = target.current === 'dark' ? 'light' : 'dark';
    target.current = next;
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Private mode: the choice just isn't remembered.
      }
      // Render now, so the crossfade's "after" snapshot already has the new icon.
      flushSync(() => setTheme(next));
    };

    // Crossfade the whole page instead of flashing it in one frame. Browsers without
    // View Transitions, and visitors who prefer reduced motion, get the instant switch.
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (typeof document.startViewTransition === 'function' && !reduceMotion) {
      // A newer click cancels the running crossfade; that rejection is expected.
      document.startViewTransition(apply).ready.catch(() => {});
    } else {
      apply();
    }
  }, []);

  return { theme, toggle };
}
