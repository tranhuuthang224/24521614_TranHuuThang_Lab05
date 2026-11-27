import { memo } from 'react';
import { useAppDispatch } from '../context/AppProvider.jsx';
import styles from './ThemeToggle.module.css';

/**
 * Exercise 0.1: Dispatch-Only ThemeToggle Component.
 * Subscribes ONLY to AppDispatchContext (never AppStateContext) so
 * changing pages, filters, or evidence data triggers ZERO re-renders here.
 */
function ThemeToggleInner({ onRender }) {
  const dispatch = useAppDispatch();
  if (typeof onRender === 'function') {
    onRender();
  }

  return (
    <button
      type="button"
      className={styles.toggleBtn}
      onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
      aria-label="Toggle color theme"
      data-testid="theme-toggle"
    >
      <span className={styles.darkOnly} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
        <span>Light Mode</span>
      </span>

      <span className={styles.lightOnly} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <span>Dark Mode</span>
      </span>
    </button>
  );
}

export const ThemeToggle = memo(ThemeToggleInner);
export default ThemeToggle;
