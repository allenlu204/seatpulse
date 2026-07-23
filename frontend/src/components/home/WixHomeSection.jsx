export default function WixHomeSection({
  imageLeft = false,
  imageSrc,
  imageAlt = '',
  dark = true,
  children,
}) {
  const sectionClass = `wix-home-section ${dark ? 'wix-home-section--dark' : 'wix-home-section--light'}`

  const imageCol = (
    <div className="wix-home-section__image-col">
      <img src={imageSrc} alt={imageAlt} loading="lazy" />
    </div>
  )

  const textCol = (
    <div className="wix-home-section__text-col">
      {children}
    </div>
  )

  return (
    <section className={sectionClass}>
      <div className="wix-home-section__grid">
        {imageLeft ? imageCol : textCol}
        {imageLeft ? textCol : imageCol}
      </div>
    </section>
  )
}
