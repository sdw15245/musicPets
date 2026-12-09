import { useLocation, useNavigate } from 'react-router-dom'
import { TabsList, TabsRoot, TabsTrigger } from 'seed-design/ui/tabs'
import { loadResultPage } from '../../routeModules'
import { useMobileViewport } from '../../shared/useMobileViewport'

const tabs = [
  { to: '/result', label: '최근 결과' },
  { to: '/history', label: '분석 기록' },
  { to: '/pets', label: '만난 펫' },
] as const

// These three move between pages, so they are SEED Tabs (navigation), not a Segmented Control (which filters in place).
// The tabs own no content: each page renders below them, as in SEED's standalone Tabs example.
export default function TasteNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // Phones split the width in three; wider screens keep each tab as wide as its label.
  const mobile = useMobileViewport()
  const current = tabs.find(tab => pathname === tab.to || pathname.startsWith(tab.to + '/'))?.to ?? '/result'
  return <nav className="taste-nav" aria-label="내 취향 메뉴">
    <TabsRoot value={current} onValueChange={value => { if (value !== current) navigate(value) }} triggerLayout={mobile ? 'fill' : 'hug'} size="medium" tone="transparent">
      <TabsList>
        {tabs.map(tab => <TabsTrigger key={tab.to} value={tab.to}
          onPointerEnter={tab.to === '/result' ? () => { void loadResultPage() } : undefined}>{tab.label}</TabsTrigger>)}
      </TabsList>
    </TabsRoot>
  </nav>
}
