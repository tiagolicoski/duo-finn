import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown } from 'lucide-react'
import { useFinance } from '../context/FinanceContext'
import type { InstallmentPurchase } from '../data/types'
import { monthKeyToLabel } from '../data/sheetTemplate'
import { currentMonthKey } from '../utils/overviewFromSheet'
import {
  agendaByMonth,
  installmentProgress,
  monthKeyToDate,
  purchaseSlots,
  purchaseTotal,
  shiftMonthKey,
  splitPurchase,
  summarizeInstallments,
  normalizeInstallmentCards,
} from '../utils/installments'
import {
  formatMoneyField,
  formatPurchaseTyping,
  newId,
  parseAmount,
  purchaseTypingCaret,
} from '../utils/format'
import { ConfirmDialog } from './planilha/ConfirmDialog'
import { MonthGridPicker } from './MonthPicker'
import './Parcelas.css'

function moneyField(value: number): string {
  return formatMoneyField(value)
}

function monthLabel(key: string): string {
  return monthKeyToLabel(key).replace('/', ' de ')
}

const emptyDraft = (startKey: string) => ({
  id: '',
  label: '',
  purchaseAmount: '',
  count: '',
  startKey,
  cardLabel: '',
})

type ListFilter = 'open' | 'paid' | 'all'
type ListSort = 'remaining' | 'remaining-asc' | 'start' | 'end' | 'name' | 'card'

const SORT_OPTIONS: { id: ListSort; label: string }[] = [
  { id: 'remaining', label: 'Maior falta primeiro' },
  { id: 'remaining-asc', label: 'Menor falta primeiro' },
  { id: 'start', label: 'Primeira parcela' },
  { id: 'end', label: 'Termina primeiro' },
  { id: 'name', label: 'Nome' },
  { id: 'card', label: 'Cartão' },
]

function lastInstallmentKey(purchase: InstallmentPurchase): string {
  return shiftMonthKey(purchase.startKey, Math.max(1, purchase.count) - 1)
}

function comparePurchases(
  a: { purchase: InstallmentPurchase; progress: ReturnType<typeof installmentProgress> },
  b: { purchase: InstallmentPurchase; progress: ReturnType<typeof installmentProgress> },
  sort: ListSort,
): number {
  const byName = a.purchase.label.localeCompare(b.purchase.label, 'pt-BR')
  const byStart = a.purchase.startKey.localeCompare(b.purchase.startKey) || byName
  if (sort === 'remaining-asc') {
    return a.progress.remainingAmount - b.progress.remainingAmount || byStart
  }
  if (sort === 'start') return byStart
  if (sort === 'end') {
    return lastInstallmentKey(a.purchase).localeCompare(lastInstallmentKey(b.purchase)) || byName
  }
  if (sort === 'name') return byName || byStart
  if (sort === 'card') {
    const aCard = a.purchase.cardLabel.trim()
    const bCard = b.purchase.cardLabel.trim()
    if (!aCard !== !bCard) return aCard ? -1 : 1
    return aCard.localeCompare(bCard, 'pt-BR') || byName
  }
  return b.progress.remainingAmount - a.progress.remainingAmount || byStart
}

function CardPicker({
  value,
  cards,
  custom,
  onChange,
  onCustom,
  onRemove,
}: {
  value: string
  cards: string[]
  custom: boolean
  onChange: (label: string) => void
  onCustom: () => void
  onRemove: (label: string) => void
}) {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null)

  useEffect(() => {
    if (!open) return
    function place() {
      const anchor = anchorRef.current?.getBoundingClientRect()
      if (!anchor) return
      setBox({ top: anchor.bottom + 8, left: anchor.left, width: Math.max(anchor.width, 196) })
    }
    place()
    function onPointer(event: MouseEvent) {
      const target = event.target as Node
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const shown = custom ? 'Outro cartão' : value || 'Escolher cartão'

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className="parcelas-card-trigger"
        aria-label="Cartão"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{shown}</span>
        <ChevronDown size={14} strokeWidth={1.75} />
      </button>
      {open && box
        ? createPortal(
            <div
              ref={panelRef}
              className="parcelas-card-panel"
              style={{ top: box.top, left: box.left, width: box.width }}
              role="listbox"
              aria-label="Cartões"
            >
              <button
                type="button"
                role="option"
                aria-selected={!custom && !value}
                className={!custom && !value ? 'is-selected' : undefined}
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
              >
                Escolher cartão
              </button>
              {cards.map((name) => (
                <div key={name} className="parcelas-card-option">
                  <button
                    type="button"
                    role="option"
                    aria-selected={!custom && value === name}
                    className={!custom && value === name ? 'is-selected' : undefined}
                    onClick={() => {
                      onChange(name)
                      setOpen(false)
                    }}
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    className="parcelas-card-remove"
                    aria-label={`Remover ${name}`}
                    onClick={() => onRemove(name)}
                  >
                    Remover
                  </button>
                </div>
              ))}
              <button
                type="button"
                role="option"
                aria-selected={custom}
                className={custom ? 'is-selected' : undefined}
                onClick={() => {
                  onCustom()
                  setOpen(false)
                }}
              >
                Outro cartão
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

function SortPicker({
  value,
  onChange,
}: {
  value: ListSort
  onChange: (value: ListSort) => void
}) {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null)
  const shown = SORT_OPTIONS.find((option) => option.id === value)?.label ?? 'Ordenar'

  useEffect(() => {
    if (!open) return
    function place() {
      const anchor = anchorRef.current?.getBoundingClientRect()
      if (!anchor) return
      const width = Math.max(anchor.width, 196)
      const left = Math.min(anchor.left, window.innerWidth - width - 8)
      setBox({ top: anchor.bottom + 8, left: Math.max(8, left), width })
    }
    place()
    function onPointer(event: MouseEvent) {
      const target = event.target as Node
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className="parcelas-select"
        aria-label="Ordenar compras"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{shown}</span>
        <ChevronDown size={14} strokeWidth={1.75} />
      </button>
      {open && box
        ? createPortal(
            <div
              ref={panelRef}
              className="parcelas-card-panel parcelas-sort-panel"
              style={{ top: box.top, left: box.left, width: box.width }}
              role="listbox"
              aria-label="Ordenar compras"
            >
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="option"
                  aria-selected={option.id === value}
                  className={option.id === value ? 'is-selected' : undefined}
                  onClick={() => {
                    onChange(option.id)
                    setOpen(false)
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

function draftProblems(draft: ReturnType<typeof emptyDraft>): string[] {
  const problems: string[] = []
  if (!draft.label.trim()) problems.push('Falta o nome da compra.')
  if (!draft.purchaseAmount.trim()) problems.push('Falta o valor da compra.')
  else {
    const amount = parseAmount(draft.purchaseAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      problems.push('O valor da compra precisa ser maior que zero.')
    }
  }
  const count = Number(draft.count)
  if (!draft.count.trim() || !Number.isInteger(count) || count < 1 || count > 48) {
    problems.push('A quantidade precisa ser um número de 1 a 48.')
  }
  return problems
}

function splitPreview(amountText: string, countText: string, startKey: string) {
  const amount = parseAmount(amountText)
  const count = Number(countText)
  if (!(amount > 0) || !Number.isInteger(count) || count < 1 || count > 48) return null
  const parts = splitPurchase(amount, count)
  const first = parts[0] ?? 0
  const last = parts[parts.length - 1] ?? first
  return {
    count,
    first,
    last,
    lastDiffers: last !== first,
    lastKey: shiftMonthKey(startKey, count - 1),
  }
}

export function Parcelas() {
  const { state, dispatch, formatBRL } = useFinance()
  const purchases = state.installmentPurchases ?? []
  const [draft, setDraft] = useState(() => emptyDraft(currentMonthKey()))
  const [removeId, setRemoveId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [filter, setFilter] = useState<ListFilter>('open')
  const [sort, setSort] = useState<ListSort>('remaining')
  const [customCard, setCustomCard] = useState(false)
  const [removeCard, setRemoveCard] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<ReturnType<typeof emptyDraft> | null>(null)
  const [editCustomCard, setEditCustomCard] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const removeTarget = purchases.find((item) => item.id === removeId)
  const agenda = agendaByMonth(purchases)
  const todayKey = currentMonthKey()
  const monthKey = state.activeSheetMonthKey
  const amountRef = useRef<HTMLInputElement>(null)
  const editAmountRef = useRef<HTMLInputElement>(null)
  const preview = splitPreview(draft.purchaseAmount, draft.count, draft.startKey)
  const editPreview = editDraft
    ? splitPreview(editDraft.purchaseAmount, editDraft.count, editDraft.startKey)
    : null
  const summary = summarizeInstallments(
    purchases,
    { kind: 'month', key: monthKey },
    monthKeyToDate(monthKey),
  )
  const selectedMonthTotal = agenda.find((month) => month.key === monthKey)?.total ?? 0
  const cardNames =
    state.installmentCards ??
    normalizeInstallmentCards(undefined, purchases, state.hiddenInstallmentCards)

  const visiblePurchases = useMemo(() => {
    const ranked = purchases.map((purchase) => ({
      purchase,
      progress: installmentProgress(purchase),
    }))
    const filtered = ranked.filter(({ progress }) => {
      const paid = progress.remainingAmount <= 0
      if (filter === 'open') return !paid
      if (filter === 'paid') return paid
      return true
    })
    filtered.sort((a, b) => {
      const aPaid = a.progress.remainingAmount <= 0
      const bPaid = b.progress.remainingAmount <= 0
      if (aPaid !== bPaid) return aPaid ? 1 : -1
      return comparePurchases(a, b, sort)
    })
    return filtered
  }, [purchases, filter, sort])

  function onPurchaseAmount(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const caret = input.selectionStart ?? input.value.length
    const next = formatPurchaseTyping(input.value)
    const pos = purchaseTypingCaret(input.value, caret, next)
    setDraft({ ...draft, purchaseAmount: next })
    setFormError(null)
    requestAnimationFrame(() => {
      amountRef.current?.setSelectionRange(pos, pos)
    })
  }

  function savePurchase() {
    const problems = draftProblems(draft)
    if (problems.length > 0) {
      setFormError(problems.join(' '))
      return
    }
    const amount = parseAmount(draft.purchaseAmount)
    const count = Number(draft.count)
    const purchase: InstallmentPurchase = {
      id: draft.id || newId(),
      label: draft.label,
      purchaseAmount: amount,
      installmentAmount: 0,
      count,
      startKey: draft.startKey,
      cardLabel: draft.cardLabel,
    }
    dispatch({ type: 'SAVE_INSTALLMENT', purchase })
    setDraft(emptyDraft(draft.startKey))
    setCustomCard(false)
    setFormError(null)
  }

  function onEditAmount(event: ChangeEvent<HTMLInputElement>) {
    if (!editDraft) return
    const input = event.target
    const caret = input.selectionStart ?? input.value.length
    const next = formatPurchaseTyping(input.value)
    const pos = purchaseTypingCaret(input.value, caret, next)
    setEditDraft({ ...editDraft, purchaseAmount: next })
    setEditError(null)
    requestAnimationFrame(() => {
      editAmountRef.current?.setSelectionRange(pos, pos)
    })
  }

  function editPurchase(purchase: InstallmentPurchase) {
    const cardLabel = purchase.cardLabel.trim()
    setEditDraft({
      id: purchase.id,
      label: purchase.label,
      purchaseAmount: moneyField(purchaseTotal(purchase)),
      count: String(purchase.count),
      startKey: purchase.startKey,
      cardLabel,
    })
    setEditCustomCard(Boolean(cardLabel) && !cardNames.includes(cardLabel))
    setEditError(null)
  }

  function cancelEdit() {
    setEditDraft(null)
    setEditCustomCard(false)
    setEditError(null)
  }

  function saveEdit() {
    if (!editDraft) return
    const problems = draftProblems(editDraft)
    if (problems.length > 0) {
      setEditError(problems.join(' '))
      return
    }
    const purchase: InstallmentPurchase = {
      id: editDraft.id,
      label: editDraft.label,
      purchaseAmount: parseAmount(editDraft.purchaseAmount),
      installmentAmount: 0,
      count: Number(editDraft.count),
      startKey: editDraft.startKey,
      cardLabel: editDraft.cardLabel,
    }
    dispatch({ type: 'SAVE_INSTALLMENT', purchase })
    cancelEdit()
  }

  function scrollToAgenda() {
    document.getElementById('parcelas-agenda')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="parcelas">
      <header className="parcelas-intro">
        <div>
          <h2>Parcelas</h2>
          <p>
            Digite o valor total da compra. O app divide pela quantidade e a última parcela fica
            com os centavos que sobram. O valor do cartão na planilha continua digitado à mão.
            Estas parcelas não entram no saldo, nas contas a pagar nem no caixa do mês. O resumo
            segue o mês do topo: falta pagar, compras em aberto e neste mês contam a partir desse
            mês, e o mês escolhido ainda entra em Falta pagar. A lista e a agenda mostram todas as
            compras.
          </p>
        </div>
      </header>

      <form
        className="card parcelas-form"
        onSubmit={(event) => {
          event.preventDefault()
          savePurchase()
        }}
      >
        <label>
          Compra
          <input
            value={draft.label}
            placeholder="Ex.: sofá da sala"
            onChange={(event) => {
              setDraft({ ...draft, label: event.target.value })
              setFormError(null)
            }}
          />
        </label>
        <label>
          Valor da compra
          <input
            ref={amountRef}
            inputMode="decimal"
            placeholder="0,00"
            value={draft.purchaseAmount}
            onChange={onPurchaseAmount}
            onBlur={(event) => {
              const raw = event.target.value.trim()
              const amount = parseAmount(raw)
              setDraft((current) => ({
                ...current,
                purchaseAmount: !raw ? '' : amount > 0 ? formatMoneyField(amount) : '0,00',
              }))
            }}
          />
        </label>
        <label>
          Quantidade
          <input
            inputMode="numeric"
            placeholder="3"
            value={draft.count}
            onChange={(event) => {
              setDraft({ ...draft, count: event.target.value })
              setFormError(null)
            }}
          />
        </label>
        <div className="parcelas-field">
          <label htmlFor="parcelas-primeira">Primeira parcela</label>
          <MonthGridPicker
            id="parcelas-primeira"
            ariaLabel="Primeira parcela"
            value={draft.startKey}
            onChange={(startKey) => setDraft({ ...draft, startKey })}
          />
        </div>
        <div className="parcelas-field">
          <span>Cartão</span>
          <CardPicker
            value={draft.cardLabel}
            cards={cardNames}
            custom={customCard}
            onChange={(cardLabel) => {
              setCustomCard(false)
              setDraft({ ...draft, cardLabel })
              setFormError(null)
            }}
            onCustom={() => {
              setCustomCard(true)
              setDraft({ ...draft, cardLabel: '' })
              setFormError(null)
            }}
            onRemove={(label) => setRemoveCard(label)}
          />
          {customCard ? (
            <input
              value={draft.cardLabel}
              placeholder="Nome do cartão"
              onChange={(event) => {
                setDraft({ ...draft, cardLabel: event.target.value })
                setFormError(null)
              }}
            />
          ) : null}
        </div>
        <div className="parcelas-form-actions">
          <span className="parcelas-actions-label" aria-hidden="true">
            Ação
          </span>
          <div className="parcelas-form-actions-row">
            <button type="submit" className="parcelas-btn primary">
              Adicionar
            </button>
          </div>
        </div>
        <p className="parcelas-field-help">Use um nome que descreva a compra.</p>
        {preview ? (
          <p className="parcelas-preview" aria-live="polite">
            {preview.count}x de {formatBRL(preview.first)}
            {preview.lastDiffers ? ` · última ${formatBRL(preview.last)}` : ''}
            {` · última parcela em ${monthLabel(preview.lastKey)}`}
          </p>
        ) : null}
        {formError ? (
          <p className="parcelas-error" role="alert">
            {formError}
          </p>
        ) : null}
      </form>

      {purchases.length > 0 ? (
        <div className="card parcelas-summary">
          <div className="parcelas-summary-head">
            <p className="card-title">Resumo</p>
            <button type="button" className="parcelas-btn" onClick={scrollToAgenda}>
              Ver agenda
            </button>
          </div>
          <div className="parcelas-summary-stats">
            <div>
              <span>Falta pagar</span>
              <strong>{formatBRL(summary.remainingAmount)}</strong>
            </div>
            <div>
              <span>Compras em aberto</span>
              <strong>
                {summary.openCount} de {summary.purchaseCount}
              </strong>
            </div>
            <div>
              <span>Neste mês</span>
              <strong>{formatBRL(selectedMonthTotal)}</strong>
            </div>
          </div>
          {summary.byCard.length > 0 ? (
            <ul className="parcelas-summary-cards">
              {summary.byCard.map((card) => (
                <li key={card.label}>
                  <span>{card.label}</span>
                  <strong>
                    neste mês {formatBRL(card.period)} · falta {formatBRL(card.remaining)}
                  </strong>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="card parcelas-list">
        <div className="parcelas-list-head">
          <p className="card-title">Compras</p>
          {purchases.length > 0 ? (
            <div className="parcelas-list-controls">
              <div className="parcelas-filter" role="group" aria-label="Filtro das compras">
                {(
                  [
                    ['open', 'Em aberto'],
                    ['paid', 'Quitadas'],
                    ['all', 'Todas'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={filter === id ? 'active' : undefined}
                    aria-pressed={filter === id}
                    onClick={() => {
                      setFilter(id)
                      cancelEdit()
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <SortPicker value={sort} onChange={setSort} />
            </div>
          ) : null}
        </div>
        {purchases.length === 0 ? (
          <p className="parcelas-note">Nenhuma compra parcelada.</p>
        ) : visiblePurchases.length === 0 ? (
          <p className="parcelas-note">
            {filter === 'paid' ? 'Nenhuma compra quitada.' : 'Nenhuma compra em aberto.'}
          </p>
        ) : (
          <ul>
            {visiblePurchases.map(({ purchase, progress }) => {
              const slots = purchaseSlots(purchase)
              const first = slots[0]
              const last = slots[slots.length - 1]
              const paid = progress.remainingAmount <= 0
              const lastDiffers = Boolean(first && last && first.amount !== last.amount)
              if (editDraft?.id === purchase.id) {
                return (
                  <li key={purchase.id} className="is-editing">
                    <form
                      className="parcelas-edit"
                      onSubmit={(event) => {
                        event.preventDefault()
                        saveEdit()
                      }}
                    >
                      <label>
                        Compra
                        <input
                          value={editDraft.label}
                          placeholder="Ex.: sofá da sala"
                          onChange={(event) => {
                            setEditDraft({ ...editDraft, label: event.target.value })
                            setEditError(null)
                          }}
                        />
                      </label>
                      <label>
                        Valor da compra
                        <input
                          ref={editAmountRef}
                          inputMode="decimal"
                          placeholder="0,00"
                          value={editDraft.purchaseAmount}
                          onChange={onEditAmount}
                          onBlur={(event) => {
                            const raw = event.target.value.trim()
                            const amount = parseAmount(raw)
                            setEditDraft((current) =>
                              current
                                ? {
                                    ...current,
                                    purchaseAmount: !raw ? '' : amount > 0 ? formatMoneyField(amount) : '0,00',
                                  }
                                : current,
                            )
                          }}
                        />
                      </label>
                      <label>
                        Quantidade
                        <input
                          inputMode="numeric"
                          placeholder="3"
                          value={editDraft.count}
                          onChange={(event) => {
                            setEditDraft({ ...editDraft, count: event.target.value })
                            setEditError(null)
                          }}
                        />
                      </label>
                      <div className="parcelas-field">
                        <label htmlFor="parcelas-primeira-edicao">Primeira parcela</label>
                        <MonthGridPicker
                          id="parcelas-primeira-edicao"
                          ariaLabel="Primeira parcela"
                          value={editDraft.startKey}
                          onChange={(startKey) => setEditDraft({ ...editDraft, startKey })}
                        />
                      </div>
                      <div className="parcelas-field">
                        <span>Cartão</span>
                        <CardPicker
                          value={editDraft.cardLabel}
                          cards={cardNames}
                          custom={editCustomCard}
                          onChange={(cardLabel) => {
                            setEditCustomCard(false)
                            setEditDraft({ ...editDraft, cardLabel })
                            setEditError(null)
                          }}
                          onCustom={() => {
                            setEditCustomCard(true)
                            setEditDraft({ ...editDraft, cardLabel: '' })
                            setEditError(null)
                          }}
                          onRemove={(label) => setRemoveCard(label)}
                        />
                        {editCustomCard ? (
                          <input
                            value={editDraft.cardLabel}
                            placeholder="Nome do cartão"
                            onChange={(event) => {
                              setEditDraft({ ...editDraft, cardLabel: event.target.value })
                              setEditError(null)
                            }}
                          />
                        ) : null}
                      </div>
                      <div className="parcelas-form-actions">
                        <span className="parcelas-actions-label" aria-hidden="true">
                          Ação
                        </span>
                        <div className="parcelas-form-actions-row">
                          <button type="button" className="parcelas-btn" onClick={cancelEdit}>
                            Cancelar
                          </button>
                          <button type="submit" className="parcelas-btn primary">
                            Salvar
                          </button>
                        </div>
                      </div>
                      {editPreview ? (
                        <p className="parcelas-preview" aria-live="polite">
                          {editPreview.count}x de {formatBRL(editPreview.first)}
                          {editPreview.lastDiffers ? ` · última ${formatBRL(editPreview.last)}` : ''}
                          {` · última parcela em ${monthLabel(editPreview.lastKey)}`}
                        </p>
                      ) : null}
                      {editError ? (
                        <p className="parcelas-error" role="alert">
                          {editError}
                        </p>
                      ) : null}
                    </form>
                  </li>
                )
              }
              return (
                <li key={purchase.id} className={paid ? 'is-paid' : undefined}>
                  <div>
                    <strong>
                      {purchase.label}
                      {paid ? <span className="parcelas-paid-badge">Quitada</span> : null}
                    </strong>
                    <p>
                      {purchase.count}x de {formatBRL(first?.amount ?? purchase.installmentAmount)}
                      {lastDiffers ? ` · última ${formatBRL(last!.amount)}` : ''}
                      {purchase.cardLabel ? ` · ${purchase.cardLabel}` : ''}
                    </p>
                    <p>
                      Primeira: {monthLabel(purchase.startKey)}
                      {last ? ` · Última: ${monthLabel(last.monthKey)}` : ''}
                    </p>
                    <p>
                      {progress.passed} já passaram · {progress.remaining} faltam · total{' '}
                      {formatBRL(progress.total)}
                    </p>
                  </div>
                  <div className="parcelas-remaining">
                    <span>Falta pagar</span>
                    <strong>{formatBRL(progress.remainingAmount)}</strong>
                  </div>
                  <div className="parcelas-row-actions">
                    <button type="button" className="parcelas-btn" onClick={() => editPurchase(purchase)}>
                      Editar
                    </button>
                    <button
                      type="button"
                      className="parcelas-btn danger"
                      onClick={() => setRemoveId(purchase.id)}
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="parcelas-agenda" id="parcelas-agenda">
        {agenda.length === 0 ? (
          <p className="parcelas-note">A agenda aparece quando houver uma compra.</p>
        ) : (
          agenda.map((month) => {
            const monthCards = [
              ...new Set(month.slots.map((slot) => slot.cardLabel.trim()).filter(Boolean)),
            ]
            return (
              <section
                key={month.key}
                className={`card parcelas-month${
                  month.key === todayKey ? ' is-current' : month.key < todayKey ? ' is-past' : ''
                }`}
              >
                <header>
                  <p>
                    {month.label}
                    {monthCards.length === 1 ? <em> · {monthCards[0]}</em> : null}
                  </p>
                  <strong>{formatBRL(month.total)}</strong>
                </header>
                <ul>
                  {month.slots.map((slot) => (
                    <li key={`${slot.purchaseId}-${slot.number}`}>
                      <span>
                        {slot.label}{' '}
                        <em>
                          {slot.number}/{slot.count}
                          {monthCards.length === 1 || !slot.cardLabel ? '' : ` · ${slot.cardLabel}`}
                        </em>
                      </span>
                      <strong>{formatBRL(slot.amount)}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })
        )}
      </div>

      <ConfirmDialog
        open={removeId != null}
        title="Excluir compra"
        message={`Excluir "${removeTarget?.label ?? 'esta compra'}" e todas as parcelas dela? O valor do cartão na planilha não muda.`}
        confirmLabel="Excluir"
        danger
        onCancel={() => setRemoveId(null)}
        onConfirm={() => {
          if (!removeId) return
          dispatch({ type: 'REMOVE_INSTALLMENT', id: removeId })
          if (editDraft?.id === removeId) cancelEdit()
          setRemoveId(null)
        }}
      />
      <ConfirmDialog
        open={removeCard != null}
        title="Remover cartão"
        message={`Remover "${removeCard ?? 'este cartão'}" da lista? As compras já lançadas continuam com esse nome.`}
        confirmLabel="Remover"
        danger
        onCancel={() => setRemoveCard(null)}
        onConfirm={() => {
          if (!removeCard) return
          dispatch({ type: 'REMOVE_INSTALLMENT_CARD', label: removeCard })
          if (draft.cardLabel === removeCard) {
            setDraft({ ...draft, cardLabel: '' })
            setCustomCard(false)
          }
          if (editDraft?.cardLabel === removeCard) {
            setEditDraft({ ...editDraft, cardLabel: '' })
            setEditCustomCard(false)
          }
          setRemoveCard(null)
        }}
      />
    </section>
  )
}
