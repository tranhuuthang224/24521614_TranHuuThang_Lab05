import { useId, useMemo } from 'react';
import { useAppDispatch, useAppState } from '../context/AppProvider.jsx';
import EvidenceCard from './EvidenceCard.jsx';
import styles from './EvidenceGrid.module.css';

const FILTER_TAGS = [
  { id: '', label: 'All Evidence' },
  { id: 'Himass', label: 'Himass' },
  { id: 'TanVuu', label: 'TanVuu' },
  { id: 'PGS', label: 'PGS Audit' },
];

/**
 * Exercise 0.2: Zero-Effect Derived Pagination & Container Query Grid.
 * Computes filtered items, totalPages, and visibleItems purely in the render pass
 * via useMemo — zero secondary useEffect syncing or unstable array index keys.
 */
export function EvidenceGrid({
  clips: propClips,
  page: propPage,
  pageSize: propPageSize,
}) {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const searchInputId = useId();

  const clips = propClips ?? state.evidenceList;
  const filterTag = state.filterTag;
  const searchQuery = state.searchQuery;
  const pageSize = propPageSize ?? state.pageSize;
  const requestedPage = propPage ?? state.currentPage;

  // Pure derived filtering in render pass — zero secondary useEffect
  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return clips.filter((item) => {
      const matchesTag = !filterTag || item.tag === filterTag || item.player === filterTag;
      if (!matchesTag) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query) ||
        item.stage.toLowerCase().includes(query) ||
        item.matchId.toLowerCase().includes(query)
      );
    });
  }, [clips, filterTag, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, requestedPage), totalPages);

  // Pure derived pagination slice in render pass — zero secondary useEffect
  const visibleItems = useMemo(() => {
    const startIdx = (safePage - 1) * pageSize;
    return filtered.slice(startIdx, startIdx + pageSize);
  }, [filtered, safePage, pageSize]);

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, index) => index + 1),
    [totalPages]
  );

  return (
    <section
      className={`evidence-container ${styles.evidenceContainer}`}
      aria-labelledby="evidence-archive-heading"
    >
      <header className={styles.controlsHeader}>
        <div className={styles.headingGroup}>
          <span className={styles.sprintBadge}>
            Sprint 1 • Ex 0.1 &amp; Ex 0.2
          </span>
          <h2 id="evidence-archive-heading" className={styles.sectionTitle}>
            #JusticeForHimassTanVuu Technical Evidence Archive
          </h2>
          <p className={styles.sectionSubtitle}>
            Pure useReducer Split Context + Zero-Effect Derived Pagination + Responsive @container Grid
          </p>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.filterGroup} role="group" aria-label="Filter evidence by tag">
            {FILTER_TAGS.map((tag) => {
              const isSelected = filterTag === tag.id;
              return (
                <button
                  key={tag.id || 'all'}
                  type="button"
                  aria-pressed={isSelected}
                  className={`${styles.filterBtn} ${
                    isSelected ? styles.filterBtnActive : ''
                  }`}
                  onClick={() => dispatch({ type: 'SET_FILTER_TAG', payload: tag.id })}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>

          <div className={styles.searchField}>
            <label htmlFor={searchInputId} className={styles.searchLabel}>
              Search telemetry
            </label>
            <input
              id={searchInputId}
              type="search"
              value={searchQuery}
              onChange={(e) =>
                dispatch({ type: 'SET_SEARCH_QUERY', payload: e.target.value })
              }
              placeholder="Search match ID, stage, or summary..."
              className={styles.searchInput}
            />
          </div>
        </div>

        <output className={styles.statusSummary} aria-live="polite">
          Showing {visibleItems.length} of {filtered.length} verified clip(s) — Page {safePage} of {totalPages}
        </output>
      </header>

      {visibleItems.length === 0 ? (
        <div className={styles.emptyState}>
          <p>No telemetry clips match your current filter criteria.</p>
          <button
            type="button"
            className={styles.resetBtn}
            onClick={() => dispatch({ type: 'RESET_FILTERS' })}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className={`grid-layout ${styles.gridLayout}`}>
          {visibleItems.map((clip) => (
            <EvidenceCard key={clip._id} clip={clip} />
          ))}
        </div>
      )}

      <nav className={styles.pagination} aria-label="Evidence pages">
        <button
          type="button"
          className={styles.pageBtn}
          disabled={safePage <= 1}
          onClick={() => dispatch({ type: 'SET_PAGE', payload: safePage - 1 })}
          aria-label="Previous page"
        >
          Prev
        </button>

        <div className={styles.pageNumbers}>
          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              className={`${styles.pageBtn} ${
                num === safePage ? styles.pageBtnActive : ''
              }`}
              aria-current={num === safePage ? 'page' : undefined}
              onClick={() => dispatch({ type: 'SET_PAGE', payload: num })}
            >
              {num}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.pageBtn}
          disabled={safePage >= totalPages}
          onClick={() => dispatch({ type: 'SET_PAGE', payload: safePage + 1 })}
          aria-label="Next page"
        >
          Next
        </button>
      </nav>
    </section>
  );
}

export default EvidenceGrid;
