import { Link } from 'react-router-dom'
import '../styles/wix-home.css'
import WixHomeHero    from '../components/home/WixHomeHero'
import WixHomeSection from '../components/home/WixHomeSection'

export default function Home() {
  return (
    <div className="wix-home">

      {/* ── 1. Hero — image-03 (chopsticks holding sushi) ── */}
      <WixHomeHero />

      {/* ── 2. Make a reservation that stays correct ── */}
      <section className="wix-home-section wix-home-section--dark wix-home-section--centered">
        <h2 className="wix-home-section__heading-lg">
          Make a reservation that stays correct
        </h2>
        <Link to="/reservation" className="wix-home-section__btn wix-home-section__btn--centered">
          RESERVATION
        </Link>
      </section>

      {/* ── 3. Reservation image band — image-05 (two people sharing sushi) ── */}
      <div className="wix-home-image-band wix-home-image-band--contained">
        <img
          src="/wix-home/home-image-05.avif"
          alt="Guests sharing sushi"
          className="wix-home-image-band__img"
          loading="lazy"
        />
      </div>

      {/* ── 4. Your Perfect Destination — image-01 (bowl on wooden table), image LEFT ── */}
      <WixHomeSection
        imageLeft
        imageSrc="/wix-home/home-image-01.avif"
        imageAlt="Bowl on wooden table"
        dark
      >
        <div className="wix-home-section__ornaments" aria-hidden="true">
          <img src="/wix-home/hero-ornament.svg"      alt="" className="wix-home-section__ornament" />
          <img src="/wix-home/hero-ornament-thin.svg" alt="" className="wix-home-section__ornament" />
        </div>
        <h2 className="wix-home-section__heading">Your Perfect Destination</h2>
        <p className="wix-home-section__body">
          I&apos;m a paragraph. Click here to view your own reservation and edit me.
          I&apos;m a great place for you to tell your own story and let your trip a
          little more about you.
        </p>
        <Link to="/account/reservations" className="wix-home-section__btn">
          MY RESERVATION
        </Link>
      </WixHomeSection>

      {/* ── 5. Catch of the Date From the Future — image-02 (sashimi board),
             reuses WixHomeSection's proven object-fit:contain image column so
             the complete sashimi image displays without cropping (previously
             a full-bleed `background-size: cover` background-image, which
             cropped it) ── */}
      <WixHomeSection
        imageSrc="/wix-home/home-image-02.avif"
        imageAlt="Sashimi board — catch of the date"
        dark={false}
      >
        <h2 className="wix-home-section__heading">
          Catch of the Date From the Future
        </h2>
        <p className="wix-home-section__body">
          View the list that your reservation is ready to confirm.
        </p>
        <Link to="/waitlist" className="wix-home-section__btn">
          WAITLIST
        </Link>
      </WixHomeSection>

      {/* ── 6. Making deal with a memorable journey / Confirmation — image-06 (overhead platter) ── */}
      <WixHomeSection
        imageSrc="/wix-home/home-image-06.avif"
        imageAlt="Overhead sushi platter"
        dark
      >
        <h2 className="wix-home-section__heading">
          Making deal with a memorable journey.
        </h2>
        <p className="wix-home-section__subheading">Order a wonderful moment.</p>
        <p className="wix-home-section__body">
          I&apos;m a paragraph. Click here to add your own text and edit me. It&apos;s
          easy. Just click &ldquo;Edit Text&rdquo; or double click me to add your own
          content and make changes to the font.
        </p>
        <div className="wix-home-section__ornaments" aria-hidden="true">
          <img src="/wix-home/icon-flower.svg" alt="" className="wix-home-section__ornament" style={{ height: '44px' }} />
          <img src="/wix-home/icon-window.svg" alt="" className="wix-home-section__ornament" style={{ height: '44px' }} />
          <img src="/wix-home/icon-gift.svg"   alt="" className="wix-home-section__ornament" style={{ height: '44px' }} />
        </div>
        <Link to="/confirmation" className="wix-home-section__btn">
          CONFIRMATION
        </Link>
      </WixHomeSection>

      {/* ── 7. Testimonials ── */}
      <section className="wix-home-testimonials">
        <h2 className="wix-home-testimonials__heading">
          What Our Mate Say About Us
        </h2>

        <div className="wix-home-testimonials__grid">
          <div className="wix-home-testimonials__card">
            <p className="wix-home-testimonials__quote">
              &ldquo;Awesome. You can show your elaborated crafted. Let your customers
              review you and tell their friends how great you are.&rdquo;
            </p>
            <p className="wix-home-testimonials__reviewer">— Allen LU</p>
          </div>
          <div className="wix-home-testimonials__card">
            <p className="wix-home-testimonials__quote">&ldquo;I&apos;m a testimonial.&rdquo;</p>
            <p className="wix-home-testimonials__reviewer">— Customer A</p>
          </div>
          <div className="wix-home-testimonials__card">
            <p className="wix-home-testimonials__quote">&ldquo;I&apos;m a testimonial.&rdquo;</p>
            <p className="wix-home-testimonials__reviewer">— Customer B</p>
          </div>
        </div>

        <div className="wix-home-testimonials__icons" aria-hidden="true">
          <img src="/wix-home/icon-snowflake.svg" alt="" className="wix-home-testimonials__icon" />
          <img src="/wix-home/icon-building.svg"  alt="" className="wix-home-testimonials__icon" />
          <img src="/wix-home/icon-waves.svg"     alt="" className="wix-home-testimonials__icon" />
        </div>

        <Link to="/about" className="wix-home-section__btn wix-home-section__btn--centered">
          ABOUT
        </Link>
      </section>

      {/* ── 8. Testimonial image band — image-04 (restaurant diner with sushi) ── */}
      <div className="wix-home-image-band wix-home-image-band--testimonial">
        <img
          src="/wix-home/home-image-04.avif"
          alt="Restaurant dining with sushi"
          className="wix-home-image-band__img"
          loading="lazy"
        />
      </div>

    </div>
  )
}
