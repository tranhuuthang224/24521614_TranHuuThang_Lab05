import { createContext, useContext, useEffect, useReducer } from 'react';
import { appReducer, INITIAL_APP_STATE } from './appReducer.js';

export const AppStateContext = createContext(null);
export const AppDispatchContext = createContext(null);

function resolveInitialState(overrides = {}) {
  let persistedTheme = INITIAL_APP_STATE.theme;
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem('lab5-theme');
      if (stored === 'light' || stored === 'dark') {
        persistedTheme = stored;
      }
    } catch {
      // Ignore storage access restrictions
    }
  }

  return {
    ...INITIAL_APP_STATE,
    theme: persistedTheme,
    ...overrides,
  };
}

/**
 * Split Context Provider (Exercise 0.1):
 * Separates frequently changing state from stable dispatch reference
 * so dispatch-only controls (e.g. ThemeToggle) never re-render on page shifts.
 */
export function AppProvider({ children, initialOverrides }) {
  const [state, dispatch] = useReducer(
    appReducer,
    initialOverrides,
    resolveInitialState
  );

  // Sync dataset.theme, color-scheme meta hint, and localStorage cleanly outside render
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) {
      colorSchemeMeta.setAttribute('content', state.theme);
    }
    try {
      window.localStorage.setItem('lab5-theme', state.theme);
    } catch {
      // Ignore storage quota / privacy mode failures
    }
  }, [state.theme]);

  // Keep theme synchronized across tabs
  useEffect(() => {
    const handleStorage = (event) => {
      if (
        event.key === 'lab5-theme' &&
        (event.newValue === 'light' || event.newValue === 'dark')
      ) {
        dispatch({ type: 'SET_THEME', payload: event.newValue });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>
        {children}
      </AppDispatchContext.Provider>
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (context === null) {
    throw new Error('useAppState must be used within an AppProvider');
  }
  return context;
}

export function useAppDispatch() {
  const context = useContext(AppDispatchContext);
  if (context === null) {
    throw new Error('useAppDispatch must be used within an AppProvider');
  }
  return context;
}
