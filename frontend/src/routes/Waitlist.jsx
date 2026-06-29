import { useState } from 'react'
import { mockRestaurants } from '../data/mockRestaurants'
import { mockSlots } from '../data/mockSlots'
import {
  mockWaitlistQueue,
  DEMO_SLOT_ID,
  DEMO_RESTAURANT_ID,
} from '../data/mockWaitlistQueue'
import WaitlistHero from '../components/waitlist/WaitlistHero'
import SlotFullPanel from '../components/waitlist/SlotFullPanel'
import WaitlistForm from '../components/waitlist/WaitlistForm'
import WaitlistQueue from '../components/waitlist/WaitlistQueue'
import PromotionExplanation from '../components/waitlist/PromotionExplanation'
import WaitlistRulesCard from '../components/waitlist/WaitlistRulesCard'
import WaitlistCancellationCard from '../components/waitlist/WaitlistCancellationCard'

const demoRestaurant = mockRestaurants.find((r) => r.id === DEMO_RESTAURANT_ID)
const demoSlot       = mockSlots.find((s) => s.id === DEMO_SLOT_ID)

export default function Waitlist() {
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
