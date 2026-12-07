// 랜딩 페이지. Hero/HowItWorks/CharacterPreview/Cta/Footer 섹션을 조립하고 스크롤 네비게이션 처리.
import { useLayoutEffect, useRef } from 'react'
import { useLandingPresentation } from './useLandingPresentation'
import HeroSection from './HeroSection'
import HowItWorksSection from './HowItWorksSection'
import CharacterPreviewSection from './CharacterPreviewSection'
import CtaSection from './CtaSection'
import Footer from './Footer'
import LandingNavbar from './LandingNavbar'

function LandingPage() {
  const presentation = useLandingPresentation()
  const introRef = useRef<HTMLDivElement>(null)
  const charactersRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    // Chrome can paint the hero before restoring a reload further down this page.
    const key = 'musicpets:landing:scroll:' + (history.state?.key ?? 'default')
    const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    try {
      const saved = sessionStorage.getItem(key)
      sessionStorage.removeItem(key)
      if (navigation?.type === 'reload' && saved !== null && Number.isFinite(Number(saved))) {
        window.scrollTo({ top: Number(saved), behavior: 'instant' })
      }
    } catch { /* The browser also restores scroll when storage is unavailable. */ }
    const rememberPosition = () => {
      try { sessionStorage.setItem(key, String(window.scrollY)) } catch { /* Storage is optional. */ }
    }
    window.addEventListener('pagehide', rememberPosition)
    return () => window.removeEventListener('pagehide', rememberPosition)
  }, [])

  const scrollTo = (key: 'intro' | 'characters') => {
    const refs = {
      intro: introRef,
      characters: charactersRef,
    }
    refs[key].current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  return (
    <div id="top" className="wf remodeled-landing">
      <LandingNavbar onNavigate={scrollTo} />
      <main>
        <HeroSection onNavigate={scrollTo} presentation={presentation} />
        <div id="intro" ref={introRef}>
          <HowItWorksSection />
        </div>
        <div id="characters" ref={charactersRef}>
          <CharacterPreviewSection presentation={presentation} />
        </div>
        <CtaSection presentation={presentation} />
      </main>
      <Footer />
    </div>
  )
}

export default LandingPage
