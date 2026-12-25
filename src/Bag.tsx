import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.tsx'
import type { Move, PlayState } from './play.ts'
import { isResting } from './practice.ts'

/** 싸우는 중에 쓰면 그 차례의 행동을 쓴다. 싸우다 쓸 수 있는 것인지는 서버가 blocked로 정한다. */
const costs: Record<string, string> = { 마시기: '마시면', 먹기: '먹으면', 감기: '감으면' }

type Props = { state: PlayState; disabled: boolean; onMove: (move: Move) => void }

/** 개수만 보이는 작은 가방 버튼. 누르면 산 물건의 목록이 화면 위에 겹쳐 열린다. */
export default function Bag({ state, disabled, onMove }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const items = state.items ?? []
  const fighting = state.combat !== null
  // 파티에서 이번 라운드에 이미 움직였거나 쓰러졌으면 다음 차례까지 기다린다.
  const waits = fighting && Boolean(state.party && isResting(state.party))

  // 바깥을 누르거나 Esc를 누르면 닫는다.
  useEffect(() => {
    if (!open) return
    const onDown = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="bag" ref={box}>
      <button type="button" className="bag-button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="bag" />가방 <strong>{items.reduce((sum, { count }) => sum + count, 0)}</strong>
      </button>
      {open && (
        <section className="bag-list" aria-label="가방">
          {items.length === 0 && <p className="entry-notice">아직 산 물건이 없어요.</p>}
          <ul>
            {items.map(({ id, name, count, text, use, blocked }) => (
              <li key={id}>
                <div>
                  <strong>{name}{count > 1 && ` ×${count}`}</strong>
                  <small>{text}</small>
                  {blocked && <small>{blocked}</small>}
                  {use && !blocked && fighting && <small className="bag-cost">{waits ? '다음 차례에 쓸 수 있어요.' : `${costs[use] ?? '쓰면'} 이번 차례를 써요.`}</small>}
                </div>
                {use && (
                  <button
                    type="button"
                    disabled={disabled || waits || Boolean(blocked)}
                    onClick={() => { setOpen(false); onMove({ type: '쓰기', targetId: id }) }}
                  >
                    {use}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
