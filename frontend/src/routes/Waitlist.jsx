import { useState } from 'react'
import { API_MODE } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { mockRestaurants } from '../data/mockRestaurants'
import { mockSlots } from '../data/mockSlots'
import {
  mockWaitlistQueue,
  DEMO_SLOT_ID,
  DEMO_RESTAURANT_ID,
} from '../data/mockWaitlistQueue'
import '../styles/waitlist.css'
import WaitlistHero from '../components/waitlist/WaitlistHero'
import SlotFullPanel from '../components/waitlist/SlotFullPanel'
import WaitlistForm from '../components/waitlist/WaitlistForm'
import WaitlistQueue from '../components/waitlist/WaitlistQueue'
import PromotionExplanation from '../components/waitlist/PromotionExplanation'
import WaitlistRulesCard from '../components/waitlist/WaitlistRulesCard'
import WaitlistCancellationCard from '../components/waitlist/WaitlistCancellationCard'
import GuestWaitlistLoginPrompt from '../components/waitlist/GuestWaitlistLoginPrompt'
import MemberActiveWaitlist from '../components/waitlist/MemberActiveWaitlist'

const demoRestaurant = mockRestaurants.find((r) => r.id === DEMO_RESTAURANT_ID)
const demoSlot       = mockSlots.find((s) => s.id === DEMO_SLOT_ID)

// FE-WAIT-02: mock/demo experience only (API_MODE !== 'live'). Unchanged from
// before this round — the mock queue (mockWaitlistQueue.js) is never reached
// by an authenticated live member; see docs/agents/final_ui_impl_functional_round2.md.
function MockWaitlistExperience() {
  const [formData, setFormData] = useState({ name: '', partySize: '2' })
  const [submitted, setSubmitted] = useState(false)

  function handleFormChange(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  function handleSubmit() {
    setSubmitted(true)
  }

  function handleReset() {
    setSubmitted(false)
    setFormData({ name: '', partySize: '2' })
  }

  return (
    <>
      <WaitlistHero />

      <SlotFullPanel restaurant={demoRestaurant} slot={demoSlot} />

      {!submitted && (
        <WaitlistForm
          formData={formData}
          onChange={handleFormChange}
          onSubmit={handleSubmit}
        />
      )}

      <WaitlistQueue
        queue={mockWaitlistQueue}
        submitted={submitted}
        currentUser={formData}
        onReset={handleReset}
      />

      <PromotionExplanation />

      <WaitlistCancellationCard />

      <WaitlistRulesCard />
    </>
  )
}

export default function Waitlist() {
  // useAuth() is safe to call unconditionally regardless of API_MODE — AuthProvider
  // wraps the whole app in App.jsx.
  const { isAuthenticated, isInitializing } = useAuth()

  if (API_MODE === 'live') {
    return (
      <>
        {/* AREA 1 — live Waitlist functionality. Rendered first so it appears
            above the existing Wix-inspired informational composition (Round 3A). */}
        {isInitializing ? (
          <section style={{ background: 'var(--waitlist-cream)', paddingTop: 'var(--space-16)', paddingBottom: 'var(--space-16)' }}>
            <div className="sp-container">
              <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                載入中…
              </p>
            </div>
          </section>
        ) : isAuthenticated ? (
          <MemberActiveWaitlist />
        ) : (
          <GuestWaitlistLoginPrompt />
        )}

        {/* AREA 2 — existing Wix-inspired informational composition, preserved
            and moved below the live functional area. WaitlistHero's gold
            top border (--waitlist-sunlight-gold) now doubles as the visual
            divider between the two areas; both share the same cream tone
            (--waitlist-cream), so there is no background seam. */}
        <WaitlistHero />
        <PromotionExplanation />
        <WaitlistCancellationCard />
        <WaitlistRulesCard />
      </>
    )
  }

  return <MockWaitlistExperience />
}
