/**
 * Evidence and roadmap adapter.
 *
 * Re-exports from existing canonical data files — no numbers are duplicated here.
 * Source of truth for evidence numbers is:
 *   frontend/src/data/aboutEvidence.js (pytest counts sourced from README)
 *   frontend/src/data/futureRoadmap.js  (roadmap items, foundation items)
 */

import {
  PYTEST_SUMMARY,
  DB_INVARIANT,
  EVIDENCE_CARDS,
  CORRECTNESS_PRINCIPLES,
  DEMO_FLOW_PAGES,
  DEMO_SLOT_MAP,
} from '../data/aboutEvidence'

import {
  FOUNDATION_ITEMS,
  ROADMAP_ITEMS,
  AI_WORKFLOW_ITEMS,
  NOT_IMPLEMENTED,
} from '../data/futureRoadmap'

export {
  PYTEST_SUMMARY,
  DB_INVARIANT,
  EVIDENCE_CARDS,
  CORRECTNESS_PRINCIPLES,
  DEMO_FLOW_PAGES,
  DEMO_SLOT_MAP,
  FOUNDATION_ITEMS,
  ROADMAP_ITEMS,
  AI_WORKFLOW_ITEMS,
  NOT_IMPLEMENTED,
}

/**
 * Convenience getter — returns the pytest + DB invariant summary together.
 *
 * TODO (future): backend could expose GET /api/evidence/summary returning
 *   { pytest_passed, pytest_warnings, db_invariant_rows } when CI runs are captured.
 */
export function getEvidenceSummary() {
  return { pytest: PYTEST_SUMMARY, dbInvariant: DB_INVARIANT }
}

/**
 * Returns the full roadmap item list.
 * All items are proposed/planned/not-started — none are implemented.
 */
export function getRoadmapItems() {
  return ROADMAP_ITEMS
}
