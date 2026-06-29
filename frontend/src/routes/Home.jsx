import HomeHero from '../components/home/HomeHero'
import DemoRestaurantGrid from '../components/home/DemoRestaurantGrid'
import CorrectnessIntro from '../components/home/CorrectnessIntro'
import FeatureOverview from '../components/home/FeatureOverview'
import HomeCTA from '../components/home/HomeCTA'

export default function Home() {
  return (
    <>
      <HomeHero />
      <DemoRestaurantGrid />
      <CorrectnessIntro />
      <FeatureOverview />
      <HomeCTA />
    </>
  )
}
