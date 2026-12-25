import type { EndingSlot } from './endingSlots.ts'

type Props = { slots: EndingSlot[]; count: string; current?: string }

export default function EndingList({ slots, count, current }: Props) {
  return (
    <>
      <p>엔딩 <strong className="value">{count}</strong> 발견</p>
      <ul className="ending-list">
        {slots.map(({ name, kind, seen, golden }, i) => (
          <li key={i} data-hidden={!seen} className={golden ? 'golden' : undefined}>
            {name}
            {kind && <span className="tag">{golden ? '진엔딩' : kind}</span>}
            {seen && name === current && <span className="tag good">이번 판</span>}
          </li>
        ))}
      </ul>
    </>
  )
}
