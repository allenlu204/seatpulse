/**
 * SeatPulse Backend API Contract Audit — Prompt 14
 *
 * Source of truth: app/api/routers/*.py, app/schemas/*.py, app/services/reservation.py
 * This file is documentation only. No network calls. No imports from UI. No fake endpoints.
 *
 * Last audited: Prompt 14 (all findings derived from reading actual backend source code)
 */

// ---------------------------------------------------------------------------
// KNOWN ENDPOINTS
// ---------------------------------------------------------------------------

export const KNOWN_ENDPOINTS = {

  // ── Health ──────────────────────────────────────────────────────────────

  health: {
    method:   'GET',
    path:     '/health',
    request:  'none',
    response: '{ status: "ok" }',
    notes:    'No authentication. Safe to wire up immediately.',
  },

  // ── Restaurants ─────────────────────────────────────────────────────────

  listRestaurants: {
    method:   'GET',
    path:     '/restaurants',
    request:  'none',
    response: `list[RestaurantRead]
    {
      id:         UUID (string),
      name:       string,
      created_at: ISO 8601 datetime string,
      updated_at: ISO 8601 datetime string,
    }`,
    canConnectNow: true,
    mismatches: [
      'RestaurantRead has no concept, description, slotLabel, capacity, confirmedCount, or tone.',
      'All these display fields are frontend-only and must remain in mockRestaurants.js.',
      'After connecting, restaurant.name from the API maps to mockRestaurant.name only.',
      'The UUIDs from the real DB will differ from the string IDs in mock data (e.g. "glasshouse-bistro").',
    ],
  },

  getRestaurant: {
    method:    'GET',
    path:      '/restaurants/{restaurant_id}',
    request:   'restaurant_id: UUID path param',
    response:  'RestaurantRead (see above) or HTTP 404 { detail: "Restaurant not found" }',
    canConnectNow: true,
  },

  listSlotsByRestaurant: {
    method:   'GET',
    path:     '/restaurants/{restaurant_id}/slots',
    request:  'restaurant_id: UUID path param',
    response: `list[SlotRead]
    {
      id:            UUID (string),
      restaurant_id: UUID (string),
      starts_at:     ISO 8601 datetime string,
      ends_at:       ISO 8601 datetime string,
      capacity:      integer,
      created_at:    ISO 8601 datetime string,
      updated_at:    ISO 8601 datetime string,
    }`,
    canConnectNow: true,
    mismatches: [
      'SlotRead has NO confirmedCount, NO waitlistedCount, NO waitlistCapacity, NO displayState.',
      'The frontend CapacityMeter needs confirmedCount — this cannot be derived from SlotRead alone.',
      'displayState (available / full_waitlist_available / full_no_waitlist / waitlist_full) cannot',
      '  be computed without confirmed_count, which the API does not return.',
      'serviceLabel ("Dinner · Saturday") and timeLabel ("18:30 – 21:00") must be derived from',
      '  starts_at / ends_at datetime formatting — not returned as strings.',
      'BLOCKING: Slot display on Reservation page requires confirmed_count from the backend.',
      '  Until the API exposes count fields, slot data must remain mock.',
    ],
  },

  getSlot: {
    method:   'GET',
    path:     '/slots/{slot_id}',
    request:  'slot_id: UUID path param',
    response: 'SlotRead (see above) or HTTP 404 { detail: "Slot not found" }',
    canConnectNow: true,
    mismatches: ['Same count/state field gaps as listSlotsByRestaurant.'],
  },

  // ── Reservations ─────────────────────────────────────────────────────────

  createReservation: {
    method: 'POST',
    path:   '/reservations',

    requestBody: `ReservationCreate (JSON body)
    {
      slot_id:         UUID (required),
      customer_id:     UUID (required) — no customer profile system exists,
      idempotency_key: string | null (optional, sent in JSON body — NOT a header),
      allow_waitlist:  boolean (optional, default: false),
    }`,

    responseCodes: {
      201: 'New reservation created (confirmed or waitlisted)',
      200: 'Idempotency replay — existing reservation returned unchanged',
      404: '{ detail: "slot_not_found" }',
      409: [
        '{ detail: "slot_full" }              — confirmed at capacity, allow_waitlist=false',
        '{ detail: "waitlist_full" }          — waitlist at DEFAULT_WAITLIST_CAPACITY (20)',
        '{ detail: "duplicate_active_reservation" } — same customer+slot already active',
        '{ detail: "idempotency_key_conflict" }     — same key used for a different slot',
      ],
    },

    responseBody: `ReservationRead
    {
      id:              UUID (string),
      slot_id:         UUID (string),
      restaurant_id:   UUID (string)  — derived from slot.restaurant_id,
      customer_id:     UUID (string),
      idempotency_key: string | null,
      status:          "confirmed" | "waitlisted" | "cancelled",
      starts_at:       ISO 8601 datetime string — derived from slot.starts_at,
      ends_at:         ISO 8601 datetime string — derived from slot.ends_at,
      cancelled_at:    ISO 8601 datetime string | null,
      created_at:      ISO 8601 datetime string,
      updated_at:      ISO 8601 datetime string,
    }`,

    idempotencyBehavior: [
      'idempotency_key is a JSON body field (not an HTTP header).',
      'Replay (same customer_id + idempotency_key) → HTTP 200, existing record returned.',
      'New creation → HTTP 201.',
      '"idempotency_replay" is NOT a field in ReservationRead — it is signaled by HTTP 200 vs 201.',
      'The frontend must distinguish replay by checking response.status (200 vs 201), not response body.',
      'Using the same key for a different slot → HTTP 409 "idempotency_key_conflict".',
    ],

    mismatches: [
      'customer_id is required as a UUID. Frontend forms collect name/email/phone — none of these',
      '  fields exist in ReservationCreate or ReservationRead. The frontend must generate a',
      '  client-side UUID for customer_id at form submission time.',
      'partySize (party_size) does NOT exist in ReservationCreate. The backend has no party size.',
      '  If collected, the frontend must discard it or store it locally only.',
      'customer name, email, phone are not stored by the backend at all.',
      'slot_full and waitlist_full are 409 error outcomes — no reservation record is created.',
      '  The frontend StatusBadge uses these as display values, which is correct, but the',
      '  frontend must handle the 409 path explicitly rather than reading a "status" field.',
    ],
  },

  cancelReservation: {
    method:  'POST',
    path:    '/reservations/{reservation_id}/cancel',
    request: 'reservation_id: UUID path param. No request body.',

    responseCodes: {
      200: 'Cancelled reservation returned (including if already cancelled — idempotent)',
      404: '{ detail: "reservation_not_found" }',
    },

    responseBody: 'ReservationRead of the CANCELLED reservation only',

    promotionBehavior: [
      'When a confirmed reservation is cancelled, the oldest waitlisted entry for that slot',
      '  is promoted to confirmed atomically (ORDER BY created_at ASC, id ASC).',
      'The cancel endpoint returns ONLY the cancelled reservation — NOT the promoted one.',
      'To verify promotion, the caller must separately fetch the formerly-waitlisted reservation.',
      'Cancelling a waitlisted reservation does NOT trigger promotion.',
      'Cancelling an already-cancelled reservation is idempotent — returns 200 with the same record.',
    ],

    canConnectNow: true,
    mismatches: [
      'Frontend has no reservation lookup endpoint to verify the promoted reservation.',
      'Cancel response only shows the cancelled record — the promotion is a background side-effect.',
    ],
  },
}

// ---------------------------------------------------------------------------
// MISSING ENDPOINTS
// ---------------------------------------------------------------------------

export const MISSING_ENDPOINTS = {

  listAllSlots: {
    description: 'GET /slots — list all slots without filtering by restaurant.',
    impact: 'Minor. Frontend can use GET /restaurants/{id}/slots per restaurant.',
    workaround: 'Chain listSlotsByRestaurant calls for each restaurant.',
  },

  getReservation: {
    description: 'GET /reservations/{reservation_id} — look up a reservation by ID.',
    impact: 'BLOCKING for Confirmation page live mode. Frontend currently shows mock scenarios.',
    workaround: 'Keep Confirmation page mock until this endpoint exists.',
  },

  listReservations: {
    description: 'GET /reservations — list reservations by customer or slot.',
    impact: 'Blocking for any history or dashboard view.',
    workaround: 'Not needed for current demo flow; keep mock.',
  },

  reservationLookupByContact: {
    description: 'No lookup by email, phone, or confirmation code/token.',
    impact: 'Guests cannot look up their reservation without the UUID.',
    workaround: 'Not applicable in current demo scope.',
  },

  slotCapacityCounts: {
    description: [
      'SlotRead does not include confirmed_count, waitlisted_count, or waitlist_capacity.',
      'These are needed for CapacityMeter and displayState computation.',
    ],
    impact: 'BLOCKING for CapacityMeter live mode. Cannot display slot fill level without these.',
    workaround: [
      'Option A: Add computed fields to SlotRead (backend change — do not do in this prompt).',
      'Option B: Add a separate GET /slots/{id}/capacity endpoint (backend change — do not do).',
      'Option C: Frontend derives confirmed_count from GET /reservations (but no such endpoint).',
      'Current: slot data must remain mock until backend exposes count fields.',
    ],
  },

  dbInvariantEndpoint: {
    description: 'No GET /evidence or GET /invariant endpoint.',
    impact: 'The About page evidence section cannot be live-wired.',
    workaround: 'About page remains static, sourced from aboutEvidence.js (README numbers).',
  },

  healthWithDetails: {
    description: 'GET /health returns { status: "ok" } only. No version, no DB check, no uptime.',
    impact: 'Cannot show meaningful system status in the UI.',
    workaround: 'Health check is usable as-is for a simple ping, not a rich status panel.',
  },
}

// ---------------------------------------------------------------------------
// FRONTEND INTEGRATION PLAN
// ---------------------------------------------------------------------------

export const FRONTEND_INTEGRATION_PLAN = {

  canConnectNow: [
    {
      adapter: 'GET /health',
      use: 'Ping to verify backend is reachable before demo. No UI change needed.',
    },
    {
      adapter: 'GET /restaurants → listRestaurants()',
      use: [
        'Can replace mock restaurant list on Reservation page.',
        'CAVEAT: RestaurantRead has only id + name. Display fields (concept, description,',
        '  tone, slotLabel, confirmedCount) must remain supplemented from mock data.',
        'Strategy: fetch real restaurant list, then merge with mock metadata by matching name.',
      ],
    },
    {
      adapter: 'GET /restaurants/{id}/slots → listSlotsByRestaurant()',
      use: [
        'Can fetch real slot list per restaurant.',
        'CAVEAT: SlotRead has no confirmed_count/waitlisted_count/displayState.',
        'Strategy: fetch real slots for structure (id, capacity, starts_at/ends_at),',
        '  but displayState and confirmedCount must remain mock until backend exposes counts.',
      ],
    },
    {
      adapter: 'POST /reservations → createReservation()',
      use: [
        'Can create a real reservation on the backend.',
        'Frontend must generate customer_id as a client-side UUID (no login system).',
        'partySize must NOT be sent — it is not in ReservationCreate.',
        'customer name/email/phone must NOT be sent — not in schema.',
        'allow_waitlist must be passed correctly from the WaitlistForm checkbox.',
        'idempotency_key should be generated per-submission (e.g. crypto.randomUUID()).',
        'Outcome: 201 = new (confirmed or waitlisted), 200 = replay, 409 = slot_full/waitlist_full.',
      ],
    },
    {
      adapter: 'POST /reservations/{id}/cancel → cancelReservation()',
      use: [
        'Can cancel a real reservation.',
        'No promotion result returned — only the cancelled record.',
        'Currently frontend has no cancel UI, so this is blocked by missing cancel flow.',
      ],
    },
  ],

  mustRemainMock: [
    {
      feature: 'Slot confirmed_count, waitlistedCount, displayState',
      reason: 'SlotRead does not expose these. CapacityMeter cannot be live until backend adds them.',
    },
    {
      feature: 'Restaurant concept, description, tone, slotLabel, confirmedCount',
      reason: 'RestaurantRead only has id + name. All display metadata is frontend-only.',
    },
    {
      feature: 'Confirmation page / reservation lookup',
      reason: 'No GET /reservations/{id} endpoint exists.',
    },
    {
      feature: 'Waitlist queue visualization (position, queuedAtLabel)',
      reason: 'No endpoint returns waitlist queue order or position for a given slot.',
    },
    {
      feature: 'Customer name, email, phone',
      reason: 'Backend has no customer profile system. customer_id is a UUID only.',
    },
    {
      feature: 'partySize',
      reason: 'Not in ReservationCreate schema. Must be collected locally only if needed for display.',
    },
    {
      feature: 'Evidence / DB invariant panel',
      reason: 'No /evidence or /invariant endpoint. About page stays static.',
    },
  ],

  mustNotBeGuessed: [
    'Do not assume any endpoint path not confirmed in this audit.',
    'Do not assume party_size will be added without a backend schema change.',
    'Do not assume customer name/email will be stored without a backend schema change.',
    'Do not assume SlotRead will gain count fields without a backend change.',
    'Do not assume a GET /reservations endpoint exists.',
    'Do not generate or infer restaurant IDs — the real DB uses UUIDs, not slug strings.',
    'Do not assume idempotency_key is an HTTP header — it is a JSON body field.',
    'Do not assume slot_full/waitlist_full create any reservation record — they do not.',
  ],

  backendChangesNeededForFullIntegration: [
    'Add confirmed_count, waitlisted_count, waitlist_capacity to SlotRead (or a new SlotDetail endpoint).',
    'Add GET /reservations/{id} endpoint for reservation lookup.',
    'Add party_size to ReservationCreate and ReservationRead if partySize UX is required.',
    'Consider a customer profile or guest token system for name/email/phone storage.',
    'Consider a GET /slots/{id}/status endpoint returning live capacity counts.',
    'Consider a GET /reservations/{id}/cancel (or allow GET on cancel endpoint) to check status.',
    'Consider a DB invariant endpoint (e.g. GET /evidence/invariant) for the About page live mode.',
  ],
}
