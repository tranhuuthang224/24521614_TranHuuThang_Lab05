import { memo } from 'react';
import styles from './EvidenceCard.module.css';

function getFpsStatus(fps) {
  if (fps >= 59.4) return { label: 'NOMINAL', tone: 'nominal' };
  if (fps >= 55) return { label: 'MARGINAL', tone: 'marginal' };
  return { label: 'DESYNC', tone: 'desync' };
}

/**
 * Displays an individual esports telemetry evidence item with WCAG-compliant contrast.
 */
function EvidenceCardInner({ clip }) {
  const status = getFpsStatus(clip.fps);

  return (
    <article className={styles.card} aria-labelledby={`clip-title-${clip._id}`}>
      <header className={styles.cardHeader}>
        <div className={styles.tagRow}>
          <span className={styles.playerBadge}>{clip.player}</span>
          <span className={styles.stageBadge}>{clip.stage}</span>
        </div>
        <span className={`${styles.statusBadge} ${styles[status.tone]}`}>
          {status.label}
        </span>
      </header>

      <h3 id={`clip-title-${clip._id}`} className={styles.title}>
        {clip.title}
      </h3>

      <p className={styles.summary}>{clip.summary}</p>

      <dl className={styles.metrics}>
        <div className={styles.metricCell}>
          <dt>FPS</dt>
          <dd>{clip.fps.toFixed(1)}</dd>
        </div>
        <div className={styles.metricCell}>
          <dt>Recoil</dt>
          <dd>{clip.verticalRecoilDeg.toFixed(1)}&deg;</dd>
        </div>
        <div className={styles.metricCell}>
          <dt>Desync</dt>
          <dd>{clip.syncOffsetMs}ms</dd>
        </div>
      </dl>

      <footer className={styles.cardFooter}>
        <span className={styles.matchId}>{clip.matchId}</span>
        <span className={styles.endorseCount}>
          {clip.endorsements} Endorsements
        </span>
      </footer>
    </article>
  );
}

export const EvidenceCard = memo(EvidenceCardInner);
export default EvidenceCard;
