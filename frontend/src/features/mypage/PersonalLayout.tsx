import type { ReactNode } from 'react'
import AppHeader from '../../shared/components/AppHeader'
import ResultLayout from '../result/ResultLayout'
import './personal.css'

export default function PersonalLayout({ title, description, actions, children, taste = false, pending = false }: { title: string; description?: string; actions?: ReactNode; children: ReactNode; taste?: boolean; pending?: boolean }) {
  const content = <>
      {description && <div className="personal-intro"><p className="personal-description">{description}</p>{actions}</div>}
      {children}
  </>
  if (taste) return <ResultLayout pending={pending}><h2 className="sr-only">{title}</h2>{content}</ResultLayout>
  return <div className="personal-page">
    <AppHeader pending={pending} />
    <main className="personal-main">
      <h1>{title}</h1>
      {content}
    </main>
  </div>
}
