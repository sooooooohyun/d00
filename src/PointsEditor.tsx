import { useEffect, useRef, type MouseEvent } from 'react'
import { groupsOf } from './groups.ts'
import { leftOf, MAX_ADDED, MAX_START, TOTAL_POINTS } from './rules.ts'

type Item<Name extends string> = { name: Name; use: string; group?: string }

type Props<Name extends string> = {
  title: string
  items: readonly Item<Name>[]
  added: Record<Name, number>
  /** 넣은 점수까지 모두 더한 값 */
  total: Record<Name, number>
  /** 이름 옆에 붙이는 짧은 말 */
  tags?: Partial<Record<Name, string>>
  empty: Record<Name, number>
  recommended: Record<Name, number>
  /** 길게 누르면 한 번에 여러 번 바뀌므로 바로 앞의 값을 받아 고친다. */
  onChange: (change: (added: Record<Name, number>) => Record<Name, number>) => void
}

/** 능력치와 기능에 점수를 나눠 넣는 목록 */
export default function PointsEditor<Name extends string>(props: Props<Name>) {
  const { title, items, added, total, tags, empty, recommended, onChange } = props
  const left = leftOf(added)

  /** 0보다 작거나, 한 칸의 한도나 남은 점수를 넘으면 들어갈 수 있는 만큼만 넣는다. */
  function setPoints(name: Name, next: (old: number) => number) {
    onChange((all) => {
      const most = Math.min(MAX_ADDED, Math.max(0, MAX_START - (total[name] - added[name])), all[name] + leftOf(all))
      return { ...all, [name]: Math.max(0, Math.min(most, next(all[name]))) }
    })
  }

  return (
    <section className="stack" aria-label={title}>
      <h2>{title}</h2>
      <p>{TOTAL_POINTS}점을 나눠 넣어요. 처음에는 {MAX_START}까지만 올릴 수 있어요. 버튼을 길게 누르거나 숫자를 직접 적어도 돼요.</p>
      <div className="two">
        <button type="button" onClick={() => onChange(() => recommended)}>추천 배분</button>
        <button type="button" onClick={() => onChange(() => empty)}>비우기</button>
      </div>
      {groupsOf(items).map(({ group, members }) => (
        <ul key={group} className="skill-list" aria-label={group || title}>
          {group && <li className="group-name">{group}</li>}
          {members.map(({ name, use }) => (
            <li key={name}>
              <div>
                <strong>{name} <span className="value">{total[name]}</span></strong>
                {tags?.[name] && <span className="tag">{tags[name]}</span>}
                <small>{use}</small>
              </div>
              <HoldButton
                label={`${name} 1점 빼기`}
                disabled={added[name] === 0}
                onStep={() => setPoints(name, (old) => old - 1)}
              >
                −
              </HoldButton>
              <input
                aria-label={`${name}에 넣은 점수`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={added[name] || ''}
                onFocus={(e) => e.target.select()}
                onClick={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const typed = Number(e.target.value.replace(/\D/g, ''))
                  setPoints(name, () => typed)
                }}
              />
              <HoldButton
                label={`${name} 1점 넣기`}
                disabled={left === 0 || added[name] === MAX_ADDED || total[name] >= MAX_START}
                onStep={() => setPoints(name, (old) => old + 1)}
              >
                +
              </HoldButton>
            </li>
          ))}
        </ul>
      ))}
    </section>
  )
}

const HOLD_DELAY = 400
const HOLD_INTERVAL = 70

type HoldButtonProps = { label: string; disabled: boolean; onStep: () => void; children: string }

/** 한 번 누르면 한 번, 길게 누르면 뗄 때까지 되풀이한다. */
function HoldButton({ label, disabled, onStep, children }: HoldButtonProps) {
  const timer = useRef(0)
  const held = useRef(false)

  // 한도에 닿아 버튼이 막히면 손을 떼는 신호가 오지 않을 수 있어 여기서 멈춘다.
  useEffect(() => {
    if (disabled) clearInterval(timer.current)
    return () => clearInterval(timer.current)
  }, [disabled])

  function start() {
    clearInterval(timer.current)
    held.current = false
    timer.current = window.setTimeout(() => {
      held.current = true
      onStep()
      timer.current = window.setInterval(onStep, HOLD_INTERVAL)
    }, HOLD_DELAY)
  }

  const stop = () => clearInterval(timer.current)

  function click(event: MouseEvent) {
    // 길게 누른 뒤 손을 뗄 때 오는 클릭은 세지 않는다. 키보드로 누르면 detail이 0이다.
    if (held.current && event.detail !== 0) return
    onStep()
  }

  return (
    <button
      type="button"
      className="hold"
      aria-label={label}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={click}
    >
      {children}
    </button>
  )
}
