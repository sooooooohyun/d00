import { useEffect, useEffectEvent, useState } from 'react'
import { playRattle, playResult, playStop, vibrate, type Dice } from './diceFeel.ts'

/** 첫 주사위가 멈출 때까지, 다음 주사위까지, 멈춘 눈을 보여 주는 시간(밀리초) */
const FIRST = 350
const NEXT = 250
const HOLD = 200
const HOLD_SPECIAL = 500
/** 전투에서는 주사위가 여러 번 구르므로 짧게 한다. */
const QUICK = 0.7

type Props = {
  speaker: string
  /** 둘을 함께 굴릴 때 어느 기능인지 */
  skill?: string
  /** 판정이 아니라 피해 주사위 */
  damage?: boolean
  dice: Dice
  /** 나만 보거나 볼 수 없는 비밀 주사위 */
  secret?: boolean
  quick?: boolean
  sound: boolean
  onDone: () => void
}

/** 이미 정해진 눈을 굴러가는 모습으로 보여 주기만 한다. */
export default function DiceRoll({ speaker, skill, damage, dice, secret, quick, sound, onDone }: Props) {
  const [stopped, setStopped] = useState(0)
  const [spin, setSpin] = useState<string[]>(['00', '0', '00'])
  const [settled, setSettled] = useState(false)

  const count = dice.faces.length
  const allStopped = stopped >= count
  const special = allStopped && (dice.result === '대성공' || dice.result === '대실패') ? dice.result : undefined

  const done = useEffectEvent(onDone)

  const tick = useEffectEvent(() => {
    if (sound) playRattle()
    setSpin(dice.sides !== 10 ? [`${pick(dice.sides) + 1}`] : [`${pick(10)}0`, `${pick(10)}`, `${pick(10)}0`])
  })

  const stop = useEffectEvent((nth: number) => {
    setStopped(nth)
    const result = nth === count ? dice.result : undefined
    if (sound) {
      playStop()
      playResult(result)
    }
    vibrate(result)
  })

  useEffect(() => {
    if (allStopped) return
    const timer = setInterval(tick, 70)
    return () => clearInterval(timer)
  }, [allStopped])

  useEffect(() => {
    const speed = quick ? QUICK : 1
    const next = NEXT * speed
    const first = FIRST * speed
    const last = first + (dice.faces.length - 1) * next
    const hold = (dice.result === '대성공' || dice.result === '대실패' ? HOLD_SPECIAL : HOLD * speed) + (dice.bonus ? 450 : 0)
    const timers = dice.faces.map((_, i) => setTimeout(() => stop(i + 1), first + i * next))
    // 보너스 주사위는 다 멈춘 뒤 잠깐 있다가 첫 주사위를 바꾸거나 사라진다.
    if (dice.bonus) timers.push(setTimeout(() => setSettled(true), last + 300))
    timers.push(setTimeout(done, last + hold))
    return () => timers.forEach(clearTimeout)
  }, [dice, quick])

  return (
    <button
      type="button"
      className={`entry-dice rolling${secret ? ' secret' : ''}`}
      data-special={special}
      aria-label="주사위가 구르는 중. 누르면 바로 결과 보기"
      onClick={onDone}
    >
      <small>{speaker}의 {secret ? '비밀 주사위' : speaker === 'GM' ? '주사위' : skill ? skill : damage ? '피해' : '판정'}</small>
      <span className="dice-row" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => {
          const still = i < stopped
          const hidden = dice.faces[i] === '?'
          const swapped = i === 0 && settled && dice.bonus?.wins
          return (
            <span key={i} className={`die d${dice.sides}${swapped ? (dice.bonus?.penalty ? ' penalty' : ' bonus') : ''}`} data-still={still}>
              {swapped ? dice.bonus?.face : still || hidden ? dice.faces[i] : spin[i]}
            </span>
          )
        })}
        {dice.bonus && !settled && (
          <span className={`die d10 ${dice.bonus.penalty ? 'penalty' : 'bonus'}`} data-still={allStopped}>
            {allStopped ? dice.bonus.face : spin[2]}
          </span>
        )}
        {dice.plus && <strong>+{dice.plus}</strong>}
      </span>
    </button>
  )
}

/** 구르는 동안 스쳐 가는 숫자. 결과와는 상관없다. */
function pick(sides: number) {
  return Math.floor(Math.random() * sides)
}
