import { BEST_VALUES, elements, type Element } from './rules.ts'

type Props = { order: Element[]; onChange: (order: Element[]) => void }

const [FIRST, SECOND, , REST] = BEST_VALUES

/** 마법사의 속성 순서 */
export default function ElementOrder({ order, onChange }: Props) {
  /** 고른 속성을 그 자리로 옮기고, 원래 있던 것과 자리를 바꾼다. */
  function put(element: Element, place: number) {
    const next = [...order]
    next[order.indexOf(element)] = order[place]
    next[place] = element
    onChange(next)
  }

  return (
    <div className="box">
      <strong>마법 속성</strong>
      {[`가장 잘하는 속성 (${FIRST})`, `그다음 (${SECOND})`].map((label, place) => (
        <div key={label} className="element-row" role="group" aria-label={label}>
          <small>{label}</small>
          {elements.map((element) => (
            <button
              key={element}
              type="button"
              aria-pressed={order[place] === element}
              disabled={place === 1 && order[0] === element}
              onClick={() => put(element, place)}
            >
              {element}
            </button>
          ))}
        </div>
      ))}
      <p>나머지 속성은 {REST}이에요: {order[2]}</p>
    </div>
  )
}
