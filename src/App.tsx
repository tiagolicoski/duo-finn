import { useCallback, useEffect, useState } from 'react'
import './App.css'
import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { OverviewCards } from './components/OverviewCards'
import { PlanilhaView } from './components/planilha/PlanilhaView'
import { Relatorios } from './components/Relatorios'
import { Parcelas } from './components/Parcelas'
import { useFinance } from './context/FinanceContext'

function Dashboard() {
  return <OverviewCards />
}

export default function App() {
  const { state, setNav } = useFinance()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])
  const openDrawer = useCallback(() => setDrawerOpen(true), [])

  useEffect(() => {
    if (
      state.nav !== 'overview' &&
      state.nav !== 'cashflow' &&
      state.nav !== 'reports' &&
      state.nav !== 'installments'
    ) {
      setNav('overview')
    }
  }, [state.nav, setNav])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 769px)')
    const onChange = () => {
      if (mq.matches) setDrawerOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [drawerOpen, closeDrawer])

  return (
    <div className="app-shell">
      <button
        type="button"
        className={`sidebar-backdrop ${drawerOpen ? 'is-open' : ''}`}
        aria-label="Fechar menu"
        onClick={closeDrawer}
        tabIndex={drawerOpen ? 0 : -1}
      />
      <Sidebar mobileOpen={drawerOpen} onNavigate={closeDrawer} />
      <h1 className="screen-reader-only">Duo Finn — Finanças em casal</h1>
      <div className="main-wrap">
        <Header onMenuClick={openDrawer} />
        <main className="main-content">
          {state.nav === 'cashflow' ? (
            <div className="cashflow-wrap">
              <PlanilhaView />
            </div>
          ) : state.nav === 'reports' ? (
            <Relatorios />
          ) : state.nav === 'installments' ? (
            <Parcelas />
          ) : (
            <Dashboard />
          )}
        </main>
      </div>
    </div>
  )
}
