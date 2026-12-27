import type { Ledger } from './play.ts'

type Chip = { key: string; label: string; value: string; done?: boolean; warn?: boolean }

/** ‘장부의 뒷장’에서만 오는 값을 한 줄로 보여 준다. 글은 서버가 준 숫자와 이름뿐이다. */
export function LedgerBar({ ledger }: { ledger: Ledger }) {
  const { plan, cart, hired, spot } = ledger
  const chips: Chip[] = []
  if (plan) chips.push({ key: 'plan', label: '찾은 조각', value: `${plan.found}/${plan.of}`, done: plan.found >= plan.of })
  if (cart) {
    chips.push(cart.stopped
      ? { key: 'cart', label: '마차', value: '붙잡음', done: true }
      : { key: 'cart', label: '마차가 떠나기까지', value: `${cart.left}라운드`, warn: cart.left <= 2 })
  }
  if (hired) chips.push({ key: 'hired', label: '동료', value: hired })
  if (spot) chips.push({ key: 'spot', label: '눈에 띔 주사위', value: `1d${spot}` })
  if (chips.length === 0) return null

  return (
    <ul className="ledger" aria-label="진행 상황">
      {chips.map(({ key, label, value, done, warn }) => (
        <li key={key} data-done={done} data-warn={warn}>
          <small>{label}</small>
          <strong>{value}</strong>
        </li>
      ))}
    </ul>
  )
}
