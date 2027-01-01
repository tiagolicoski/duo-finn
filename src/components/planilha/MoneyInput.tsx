import { useEffect, useRef, useState } from 'react'
import {
  formatMoneyField,
  formatSignedMoneyField,
  moneyValueToEdit,
  parseAmount,
  parseSignedAmount,
  signedMoneyValueToEdit,
} from '../../utils/format'

type Props = {
  value: number
  onCommit: (value: number) => void
  className?: string
  allowNegative?: boolean
  'aria-label'?: string
}

export function MoneyInput({
  value,
  onCommit,
  className,
  allowNegative = false,
  'aria-label': ariaLabel,
}: Props) {
  const formatField = allowNegative ? formatSignedMoneyField : formatMoneyField
  const [text, setText] = useState(() => formatField(value))
  const focusedRef = useRef(false)

  useEffect(() => {
    if (focusedRef.current) return
    setText(formatField(value))
  }, [value, allowNegative])

  function commit(raw: string) {
    const n = allowNegative ? parseSignedAmount(raw) : parseAmount(raw)
    onCommit(n)
    setText(formatField(n))
  }

  function handleFocus() {
    focusedRef.current = true
    setText(allowNegative ? signedMoneyValueToEdit(value) : moneyValueToEdit(value))
  }

  function handleBlur() {
    focusedRef.current = false
    commit(text)
  }

  return (
    <input
      className={className}
      value={text}
      aria-label={ariaLabel}
      onChange={(e) => setText(e.target.value)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          commit(text)
          focusedRef.current = false
          ;(e.target as HTMLInputElement).blur()
        }
      }}
      placeholder="0,00"
      inputMode="decimal"
    />
  )
}
