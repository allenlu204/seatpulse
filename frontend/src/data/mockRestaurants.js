export const mockRestaurants = [
  {
    id: 'glasshouse-bistro',
    name: 'Glasshouse Bistro',
    concept: 'Balanced capacity demo',
    description:
      'Demo scenario: 14 of 20 seats confirmed. This slot exercises the normal reservation path — slot lock acquired, confirmed count checked, insert succeeds without contention.',
    slotLabel: 'Dinner slot · Tonight',
    capacity: 20,
    confirmedCount: 14,
    href: '/reservation',
    tone: 'sage',
  },
  {
    id: 'courtyard-table',
    name: 'Courtyard Table',
    concept: 'Full slot · waitlist demo',
    description:
      'Demo scenario: slot at full capacity (16 / 16 confirmed). Attempting a reservation here demonstrates the waitlist path — FIFO queue entry, waitlisted status, and promotion on cancellation.',
    slotLabel: 'Lunch slot · Sat',
    capacity: 16,
    confirmedCount: 16,
    href: '/reservation',
    tone: 'wood',
  },
  {
    id: 'terrace-room',
    name: 'Terrace Room',
    concept: 'Near-full slot demo',
    description:
      'Demo scenario: 9 of 12 seats confirmed, 3 remaining. This slot shows the anti-oversell transaction under light pressure — lock, count verification, and insert complete within the confirmed limit.',
    slotLabel: 'Dinner slot · Sun',
    capacity: 12,
    confirmedCount: 9,
    href: '/reservation',
    tone: 'sky',
  },
]
