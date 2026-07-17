/**
 * SeatPulse frontend API adapter — barrel export.
 *
 * All functions currently run in mock mode (VITE_API_MODE=mock).
 * No network calls are made in Prompt 12.
 *
 * Future API integration will swap mock implementations for real fetch calls
 * inside each adapter module without changing these export signatures.
 */

export { API_MODE, getApiMode, assertMockMode }   from './client'
export { getStoredToken, storeToken, clearStoredToken, apiRegister, apiLogin, apiGetMe } from './auth'
export { createMemberReservation, listMemberReservations, cancelMemberReservation } from './memberReservations'
export { listRestaurants, getRestaurantById, listSlots, listSlotsByRestaurant, getSlotById } from './restaurants'
export {
  simulateReservationOutcome,
  createReservation,
  lookupReservationByToken,
  cancelReservationByToken,
  cancelReservation,
  getConfirmationScenario,
  listWaitlistQueue,
  SCENARIO_OPTIONS,
  DEMO_SLOT_ID,
  DEMO_RESTAURANT_ID,
} from './reservations'
export { getEvidenceSummary, getRoadmapItems, PYTEST_SUMMARY, DB_INVARIANT, EVIDENCE_CARDS, CORRECTNESS_PRINCIPLES, DEMO_FLOW_PAGES, DEMO_SLOT_MAP, FOUNDATION_ITEMS, ROADMAP_ITEMS, AI_WORKFLOW_ITEMS, NOT_IMPLEMENTED } from './evidence'
