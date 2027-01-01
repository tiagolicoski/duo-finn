export const OVERVIEW_CARD_IDS = [
  'saldo',
  'contas',
  'moradia',
  'cartoes',
  'detalhes',
  'caixa',
] as const

export type OverviewCardId = (typeof OVERVIEW_CARD_IDS)[number]

export const DEFAULT_OVERVIEW_CARD_ORDER: OverviewCardId[] = [...OVERVIEW_CARD_IDS]

export const OVERVIEW_CARD_LABELS: Record<OverviewCardId, string> = {
  saldo: 'Saldo previsto',
  contas: 'Contas a pagar',
  moradia: 'Moradia',
  cartoes: 'Cartões',
  detalhes: 'Detalhes da planilha',
  caixa: 'Caixa do mês',
}

const SIDE_CARDS = new Set<OverviewCardId>(['contas', 'moradia'])

export type OverviewRow =
  | { kind: 'split'; main: OverviewCardId; side: OverviewCardId[] }
  | { kind: 'side'; ids: OverviewCardId[] }
  | { kind: 'full'; id: OverviewCardId }

export function isOverviewCardId(value: unknown): value is OverviewCardId {
  return typeof value === 'string' && (OVERVIEW_CARD_IDS as readonly string[]).includes(value)
}

export function normalizeOverviewCardOrder(raw: unknown): OverviewCardId[] {
  const seen = new Set<OverviewCardId>()
  const next: OverviewCardId[] = []
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!isOverviewCardId(item) || seen.has(item)) continue
      seen.add(item)
      next.push(item)
    }
  }
  for (const id of OVERVIEW_CARD_IDS) {
    if (!seen.has(id)) next.push(id)
  }
  return next
}

export function visibleOverviewCards(
  order: OverviewCardId[],
  flags: {
    showMoradia: boolean
    showCartoes: boolean
    showDetalhes: boolean
    showCaixa: boolean
  },
): OverviewCardId[] {
  return order.filter((id) => {
    if (id === 'moradia') return flags.showMoradia
    if (id === 'cartoes') return flags.showCartoes
    if (id === 'detalhes') return flags.showDetalhes
    if (id === 'caixa') return flags.showCaixa
    return true
  })
}

export function layoutOverviewRows(ids: OverviewCardId[]): OverviewRow[] {
  const rows: OverviewRow[] = []
  let i = 0
  while (i < ids.length) {
    const id = ids[i]!
    if (id === 'saldo') {
      const side: OverviewCardId[] = []
      let j = i + 1
      while (j < ids.length && SIDE_CARDS.has(ids[j]!)) {
        side.push(ids[j]!)
        j += 1
      }
      if (side.length > 0) {
        rows.push({ kind: 'split', main: 'saldo', side })
        i = j
        continue
      }
      rows.push({ kind: 'full', id: 'saldo' })
      i += 1
      continue
    }
    if (SIDE_CARDS.has(id)) {
      const stack: OverviewCardId[] = []
      while (i < ids.length && SIDE_CARDS.has(ids[i]!)) {
        stack.push(ids[i]!)
        i += 1
      }
      rows.push({ kind: 'side', ids: stack })
      continue
    }
    rows.push({ kind: 'full', id })
    i += 1
  }
  return rows
}

export function reorderVisibleCards(
  fullOrder: OverviewCardId[],
  visible: OverviewCardId[],
  fromId: OverviewCardId,
  toId: OverviewCardId,
): OverviewCardId[] {
  if (fromId === toId) return fullOrder
  const nextVisible = [...visible]
  const from = nextVisible.indexOf(fromId)
  const to = nextVisible.indexOf(toId)
  if (from < 0 || to < 0) return fullOrder
  nextVisible.splice(from, 1)
  nextVisible.splice(to, 0, fromId)
  const visibleSet = new Set(visible)
  let index = 0
  return fullOrder.map((id) => (visibleSet.has(id) ? nextVisible[index++]! : id))
}

export function moveVisibleCard(
  fullOrder: OverviewCardId[],
  visible: OverviewCardId[],
  id: OverviewCardId,
  direction: -1 | 1,
): OverviewCardId[] {
  const index = visible.indexOf(id)
  const target = visible[index + direction]
  if (index < 0 || !target) return fullOrder
  return reorderVisibleCards(fullOrder, visible, id, target)
}
