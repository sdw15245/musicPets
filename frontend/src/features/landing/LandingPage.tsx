// 랜딩 페이지. Hero/HowItWorks/CharacterPreview/Cta/Footer 섹션을 조립하고 스크롤 네비게이션 처리.
import { useLayoutEffect, useRef, useState } from 'react'
import { useLandingPresentation } from './useLandingPresentation'
import HeroSection from './HeroSection'
import HowItWorksSection from './HowItWorksSection'
import CharacterPreviewSection from './CharacterPreviewSection'
import CtaSection from './CtaSection'
import Footer from './Footer'
import LandingNavbar from './LandingNavbar'
import { scrollBehavior } from '../../shared/motion'

const scrollKey = () => 'musicpets:landing:scroll:' + (history.state?.key ?? 'default')

/** Where a reload of this landing left off: saved on pagehide below, only for the history entry that was reloaded. */
function readReloadedScroll() {
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (navigation?.type !== 'reload') return null
  try {
    const saved = sessionStorage.getItem(scrollKey())
    return saved !== null && Number.isFinite(Number(saved)) ? Number(saved) : null
  } catch { return null }
}

function LandingPage() {
  const presentation = useLandingPresentation()
  const introRef = useRef<HTMLDivElement>(null)
  const charactersRef = useRef<HTMLDivElement>(null)
  // Read while rendering so the sections below know where the page will be when it first paints.
  const [reloadedScroll] = useState(readReloadedScroll)

  useLayoutEffect(() => {
    // Chrome can paint the hero before restoring a reload further down this page.
    const key = scrollKey()
    let stopRestoring = () => {}
    try {
      sessionStorage.removeItem(key)
      if (reloadedScroll !== null) {
        const top = reloadedScroll
        window.scrollTo({ top, behavior: 'instant' })
        // The saved position was taken with the web font (Pretendard) loaded. When it arrives after this restore, the
        // hero text at the top of the viewport moves a few pixels and Chrome's scroll anchoring follows it, so the
        // page settles 2–4px off. Restore once more when the fonts are ready, unless the reader has moved on.
        const intents = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
        let active = true
        stopRestoring = () => {
          active = false
          for (const type of intents) window.removeEventListener(type, stopRestoring)
        }
        for (const type of intents) window.addEventListener(type, stopRestoring, { passive: true })
        void document.fonts.ready.then(() => {
          if (active) window.scrollTo({ top, behavior: 'instant' })
          stopRestoring()
        })
      }
    } catch { /* The browser also restores scroll when storage is unavailable. */ }
    const rememberPosition = () => {
      try { sessionStorage.setItem(key, String(window.scrollY)) } catch { /* Storage is optional. */ }
    }
    window.addEventListener('pagehide', rememberPosition)
    return () => {
      stopRestoring()
      window.removeEventListener('pagehide', rememberPosition)
    }
  }, [reloadedScroll])

  const scrollTo = (key: 'intro' | 'characters') => {
    const refs = {
      intro: introRef,
      characters: charactersRef,
    }
    refs[key].current?.scrollIntoView({ behavior: scrollBehavior() })
  }

  return (
    <div id="top" className="wf remodeled-landing">
      <LandingNavbar onNavigate={scrollTo} />
      <main>
        <HeroSection onNavigate={scrollTo} presentation={presentation} />
        <div id="intro" ref={introRef}>
          <HowItWorksSection reloadedScroll={reloadedScroll} />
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
