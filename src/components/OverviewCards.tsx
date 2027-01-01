import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { GripVertical } from 'lucide-react'
import { CaixaDoMes } from './CaixaDoMes'
import { Cartoes } from './Cartoes'
import { ContasPagar } from './ContasPagar'
import { DetalhesPlanilha } from './DetalhesPlanilha'
import { Moradia } from './Moradia'
import { SaldoPrevisto } from './SaldoPrevisto'
import { useFinance } from '../context/FinanceContext'
import {
  OVERVIEW_CARD_LABELS,
  layoutOverviewRows,
  moveVisibleCard,
  normalizeOverviewCardOrder,
  reorderVisibleCards,
  visibleOverviewCards,
  type OverviewCardId,
} from '../utils/overviewCards'
import './OverviewCards.css'

function CardBody({ id }: { id: OverviewCardId }) {
  if (id === 'saldo') return <SaldoPrevisto />
  if (id === 'contas') return <ContasPagar />
  if (id === 'moradia') return <Moradia />
  if (id === 'cartoes') return <Cartoes />
  if (id === 'detalhes') return <DetalhesPlanilha />
  return <CaixaDoMes />
}

function cardFromPoint(x: number, y: number): OverviewCardId | null {
  const node = document.elementFromPoint(x, y)
  const slot = node instanceof Element ? node.closest('[data-overview-card]') : null
  const id = slot?.getAttribute('data-overview-card')
  return id && id in OVERVIEW_CARD_LABELS ? (id as OverviewCardId) : null
}

export function OverviewCards() {
  const { state, dispatch, derived } = useFinance()
  const order = useMemo(
    () => normalizeOverviewCardOrder(state.overviewCardOrder),
    [state.overviewCardOrder],
  )
  const visible = useMemo(
    () =>
      visibleOverviewCards(order, {
        showMoradia: derived.showMoradia,
        showCartoes: derived.showCartoes,
        showDetalhes: derived.showDetalhes,
        showCaixa: Boolean(derived.cashTiming || derived.balanceAlert),
      }),
    [
      order,
      derived.showMoradia,
      derived.showCartoes,
      derived.showDetalhes,
      derived.cashTiming,
      derived.balanceAlert,
    ],
  )
  const rows = useMemo(() => layoutOverviewRows(visible), [visible])

  const [dragId, setDragId] = useState<OverviewCardId | null>(null)
  const [overId, setOverId] = useState<OverviewCardId | null>(null)
  const dragIdRef = useRef<OverviewCardId | null>(null)
  const overIdRef = useRef<OverviewCardId | null>(null)
  const orderRef = useRef(order)
  const visibleRef = useRef(visible)
  const scrollDirRef = useRef(0)
  orderRef.current = order
  visibleRef.current = visible

  const commitOrder = (next: OverviewCardId[]) => {
    dispatch({ type: 'SET_OVERVIEW_CARD_ORDER', order: next })
  }

  const finishDrag = () => {
    const fromId = dragIdRef.current
    const toId = overIdRef.current
    dragIdRef.current = null
    overIdRef.current = null
    scrollDirRef.current = 0
    setDragId(null)
    setOverId(null)
    if (!fromId || !toId || fromId === toId) return
    commitOrder(reorderVisibleCards(orderRef.current, visibleRef.current, fromId, toId))
  }

  useEffect(() => {
    if (!dragId) return

    const onMove = (event: PointerEvent) => {
      if (!dragIdRef.current) return
      event.preventDefault()
      const margin = 56
      if (event.clientY < margin) scrollDirRef.current = -22
      else if (event.clientY > window.innerHeight - margin) scrollDirRef.current = 22
      else scrollDirRef.current = 0
      const next = cardFromPoint(event.clientX, event.clientY)
      if (!next || next === overIdRef.current) return
      overIdRef.current = next
      setOverId(next)
    }

    const onUp = () => {
      if (!dragIdRef.current) return
      finishDrag()
    }

    let frame = 0
    const tick = () => {
      if (scrollDirRef.current) window.scrollBy(0, scrollDirRef.current)
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)

    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [dragId])

  const onHandlePointerDown = (id: OverviewCardId, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragIdRef.current = id
    overIdRef.current = id
    setDragId(id)
    setOverId(id)
  }

  const onHandleKeyDown = (id: OverviewCardId, event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault()
      commitOrder(moveVisibleCard(order, visible, id, -1))
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault()
      commitOrder(moveVisibleCard(order, visible, id, 1))
    }
  }

  const renderSlot = (id: OverviewCardId): ReactNode => (
    <div
      key={id}
      className={`overview-slot${dragId === id ? ' is-dragging' : ''}${
        overId === id && dragId && dragId !== id ? ' is-drop' : ''
      }`}
      data-overview-card={id}
    >
      <button
        type="button"
        className="overview-drag-handle"
        aria-label={`Mover ${OVERVIEW_CARD_LABELS[id]}`}
        title={`Arraste para reorganizar ${OVERVIEW_CARD_LABELS[id]}`}
        onPointerDown={(event) => onHandlePointerDown(id, event)}
        onKeyDown={(event) => onHandleKeyDown(id, event)}
      >
        <GripVertical size={18} aria-hidden />
      </button>
      <CardBody id={id} />
    </div>
  )

  return (
    <div className={`overview-board${dragId ? ' is-dragging' : ''}`}>
      {rows.map((row, index) => {
        if (row.kind === 'split') {
          return (
            <div key={`split-${index}`} className="overview-split">
              <div className="overview-split-main">{renderSlot(row.main)}</div>
              <div className="overview-split-side">{row.side.map(renderSlot)}</div>
            </div>
          )
        }
        if (row.kind === 'side') {
          return (
            <div
              key={`side-${index}`}
              className={`overview-side-row${row.ids.length === 1 ? ' is-single' : ''}`}
            >
              {row.ids.map(renderSlot)}
            </div>
          )
        }
        return renderSlot(row.id)
      })}
    </div>
  )
}
