import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router';
import { AppProvider } from './context/AppProvider.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import EvidenceGrid from './components/EvidenceGrid.jsx';
import ReelsFeed from './components/ReelsFeed.jsx';
import AgentCopilotWorkspace from './components/AgentCopilotWorkspace.jsx';
import ChatWorkspace from './components/ChatWorkspace.jsx';
import styles from './App.module.css';

export function AppShell() {
  return (
    <div className={styles.appShell}>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className={styles.topHeader}>
        <div className={styles.headerContent}>
          <div className={styles.branding}>
            <span className={styles.institutionBadge}>UIT • S3T LAB 05</span>
            <h1 className={styles.appTitle}>
              #JusticeForHimassTanVuu Telemetry Portal
            </h1>
            <p className={styles.appSubtitle}>
              MSc. Tran Vinh Khiem | Student: Trần Hữu Thắng (MSSV: 24521614)
            </p>
          </div>

          <div className={styles.headerActions}>
            <nav className={styles.headerNav} aria-label="Primary">
              <NavLink
                to="/evidence"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                }
              >
                Evidence (Ex 0)
              </NavLink>
              <NavLink
                to="/reels"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                }
              >
                60fps Reels &amp; HUD (HW1)
              </NavLink>
              <NavLink
                to="/copilot"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                }
              >
                WebMCP Copilot (HW2)
              </NavLink>
              <NavLink
                to="/chat"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                }
              >
                Multi-Room Chat (HW3)
              </NavLink>
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className={styles.mainContainer}>
        <Routes>
          <Route path="/" element={<Navigate to="/evidence" replace />} />
          <Route path="/evidence" element={<EvidenceGrid />} />
          <Route path="/reels" element={<ReelsFeed />} />
          <Route path="/copilot" element={<AgentCopilotWorkspace />} />
          <Route path="/chat" element={<ChatWorkspace />} />
          <Route
            path="*"
            element={
              <div role="alert" className={styles.notFound}>
                <h2>404: Page Not Found</h2>
                <p>The requested telemetry route does not exist.</p>
                <NavLink to="/evidence" className={styles.returnLink}>
                  Return to Evidence Archive
                </NavLink>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className={styles.appFooter}>
        <p>
          University of Information Technology (UIT - VNUHCM) • Smart Software System Team (S3T)
        </p>
        <p className={styles.footerSpec}>
          Lab 05 Full-Stack: Split Context • 60fps Telemetry HUD &amp; Idempotent $inc • W3C WebMCP Copilot • Leak-Free Multi-Room Chat
        </p>
      </footer>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
