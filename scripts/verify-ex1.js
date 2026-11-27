/**
 * scripts/verify-ex1.js
 * Verification Suite for Lab 05 Branch ex1 (Sprint 1: Exercise 0.1 & Exercise 0.2)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appReducer, INITIAL_APP_STATE } from '../src/context/appReducer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const results = [];

function assert(condition, description) {
  if (condition) {
    results.push({ pass: true, desc: description });
    console.log(`  \x1b[32mPASS\x1b[0m ${description}`);
  } else {
    results.push({ pass: false, desc: description });
    console.error(`  \x1b[31mFAIL\x1b[0m ${description}`);
  }
}

console.log('\n============================================================');
console.log('  LAB 05 EX1 (SPRINT 1: EX 0.1 & EX 0.2) VERIFICATION SUITE');
console.log('============================================================\n');

// 1. Exercise 0.1: Pure Reducer Runtime & Static Checks
const reducerPath = path.join(rootDir, 'src', 'context', 'appReducer.js');
assert(fs.existsSync(reducerPath), 'appReducer.js exists');
if (fs.existsSync(reducerPath)) {
  const src = fs.readFileSync(reducerPath, 'utf8');
  assert(!src.includes('document.') && !src.includes('localStorage') && !src.includes('fetch('), 'appReducer has zero DOM/storage/network side effects');
}

const toggled = appReducer(INITIAL_APP_STATE, { type: 'TOGGLE_THEME' });
assert(toggled.theme === 'light' && INITIAL_APP_STATE.theme === 'dark', 'appReducer TOGGLE_THEME toggles dark -> light purely');
const toggledBack = appReducer(toggled, { type: 'TOGGLE_THEME' });
assert(toggledBack.theme === 'dark', 'appReducer TOGGLE_THEME toggles light -> dark purely');

const page2 = appReducer(INITIAL_APP_STATE, { type: 'SET_PAGE', payload: 2 });
assert(page2.currentPage === 2, 'appReducer SET_PAGE updates currentPage');
const filtered = appReducer(page2, { type: 'SET_FILTER_TAG', payload: 'Himass' });
assert(filtered.filterTag === 'Himass' && filtered.currentPage === 1, 'appReducer SET_FILTER_TAG resets currentPage to 1');

// 2. Exercise 0.1: Split Context Provider Contract
const providerPath = path.join(rootDir, 'src', 'context', 'AppProvider.jsx');
assert(fs.existsSync(providerPath), 'AppProvider.jsx exists');
if (fs.existsSync(providerPath)) {
  const src = fs.readFileSync(providerPath, 'utf8');
  assert(src.includes('AppStateContext = createContext(null)'), 'Exports split AppStateContext');
  assert(src.includes('AppDispatchContext = createContext(null)'), 'Exports split AppDispatchContext');
  assert(src.includes('useAppState') && src.includes('useAppDispatch'), 'Exports useAppState and useAppDispatch hooks');
  assert(src.includes('document.documentElement.dataset.theme = state.theme'), 'Synchronizes dataset.theme in useEffect([state.theme])');
}

// 3. Exercise 0.1: Dispatch-only ThemeToggle (Zero page-shift re-renders)
const togglePath = path.join(rootDir, 'src', 'components', 'ThemeToggle.jsx');
assert(fs.existsSync(togglePath), 'ThemeToggle.jsx exists');
if (fs.existsSync(togglePath)) {
  const src = fs.readFileSync(togglePath, 'utf8');
  assert(src.includes('useAppDispatch') && !src.includes('useAppState'), 'ThemeToggle subscribes ONLY to AppDispatchContext (never AppStateContext)');
  assert(src.includes('memo('), 'ThemeToggle is wrapped in React.memo');
  assert(!src.includes('class='), 'Zero legacy class= JSX typos in ThemeToggle');
}

// 4. Exercise 0.2: Zero-Effect Derived Pagination in EvidenceGrid
const gridPath = path.join(rootDir, 'src', 'components', 'EvidenceGrid.jsx');
assert(fs.existsSync(gridPath), 'EvidenceGrid.jsx exists');
if (fs.existsSync(gridPath)) {
  const src = fs.readFileSync(gridPath, 'utf8');
  assert(!/useEffect\s*\(/.test(src), 'EvidenceGrid has ZERO secondary useEffect hooks');
  assert(src.includes('useMemo'), 'EvidenceGrid derives filtered and visibleItems via useMemo');
  assert(src.includes('key={clip._id}'), 'EvidenceGrid maps cards strictly with stable key={clip._id}');
  assert(!src.includes('useState("")') && !src.includes("useState('')"), 'Zero React 8 array-as-string useState("") anti-patterns');
  assert(!src.includes('class='), 'Zero legacy class= JSX typos in EvidenceGrid');
}

// 5. Exercise 0.2: Responsive @container, 100dvh, 44x44px Touch Targets
const gridCssPath = path.join(rootDir, 'src', 'components', 'EvidenceGrid.module.css');
const appCssPath = path.join(rootDir, 'src', 'App.module.css');
const globalCssPath = path.join(rootDir, 'src', 'index.css');
if (fs.existsSync(gridCssPath) && fs.existsSync(appCssPath) && fs.existsSync(globalCssPath)) {
  const gridCss = fs.readFileSync(gridCssPath, 'utf8');
  const appCss = fs.readFileSync(appCssPath, 'utf8');
  const globalCss = fs.readFileSync(globalCssPath, 'utf8');
  assert(gridCss.includes('container-type: inline-size') && gridCss.includes('@container'), 'EvidenceGrid uses CSS @container queries instead of rigid 800px box');
  assert(appCss.includes('100dvh') || globalCss.includes('100dvh'), 'Uses modern 100dvh viewport sizing');
  assert(gridCss.includes('min-height: 44px') && gridCss.includes('min-width: 44px'), 'Enforces >= 44x44px WCAG touch targets');
  assert(globalCss.includes('color-scheme: light dark'), 'Root keeps color-scheme: light dark base declaration');
}

// 6. Deprecation & Secret Guardrail Check
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
assert(!deps['react-ticker'] && !deps['@material-ui/core'] && !deps['styled-components'], 'Zero deprecated packages (react-ticker, MUI v4, styled-components)');
assert(!fs.existsSync(path.join(rootDir, '.env')) || fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8').includes('.env'), '.env is ignored in .gitignore');

const failed = results.filter((r) => !r.pass);
console.log('\n------------------------------------------------------------');
console.log(`Summary: ${results.length - failed.length} passed, ${failed.length} failed`);
console.log('============================================================\n');

process.exit(failed.length > 0 ? 1 : 0);
