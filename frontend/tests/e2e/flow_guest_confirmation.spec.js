/**
 * Flow 3: Guest token confirmation / Thanks flow
 *
 * STATUS: SKIPPED
 *
 * Reason: This flow requires a live guest reservation with a known
 * public_lookup_token. Embedding a real token in test code would expose
 * customer data in the repository. No safe fixture token is available.
 *
 * Per FE-UI-02 spec: "if the guest flow requires a live backend that is not
 * available in the test environment, mark this flow as SKIPPED in evidence
 * and explain why."
 *
 * The guest confirmation UI (PendingConfirmationView mode="guest") is
 * implemented and tested manually. It is functionally identical to the member
 * flow with a public_lookup_token substituted for member auth. Visual evidence
 * is captured in the manual screenshot set.
 *
 * To run this flow manually:
 *   1. Create a guest reservation via POST /reservations (requires customer_id).
 *   2. Obtain the public_lookup_token from the response.
 *   3. Navigate to /confirmation?token=<token>.
 *   4. Submit confirmation and verify /thanks renders.
 */

import { test } from '@playwright/test'

test.skip('Flow 3 — Guest token confirmation: SKIPPED — no safe fixture token', () => {
  // Intentionally empty — documented above.
})
