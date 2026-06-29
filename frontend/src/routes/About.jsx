import AboutHero from '../components/about/AboutHero'
import EvidenceOverview from '../components/about/EvidenceOverview'
import CorrectnessPrincipleGrid from '../components/about/CorrectnessPrincipleGrid'
import ArchitectureEvidenceBlock from '../components/about/ArchitectureEvidenceBlock'
import DemoRestaurantStory from '../components/about/DemoRestaurantStory'
import DemoFlowMap from '../components/about/DemoFlowMap'
import ProjectScopeCard from '../components/about/ProjectScopeCard'

export default function About() {
  return (
    <>
      <AboutHero />
      <EvidenceOverview />
      <CorrectnessPrincipleGrid />
      <ArchitectureEvidenceBlock />
      <DemoRestaurantStory />
      <DemoFlowMap />
      <ProjectScopeCard />
    </>
  )
}
