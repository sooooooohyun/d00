import { useEffect, useState } from 'react'
import type { Character } from './characters.ts'
import { loadDiceSettings, prefersStill } from './diceFeel.ts'
import { forged, forgeSteps, forgingsOf, type Forging, type Struck } from './forge.ts'
import { applyStrike } from './growth.ts'
import { strikeWeapon } from './records.ts'

type Props = { character: Character; onChange: (changed: Character) => void }

/** 가진 무기를 재력으로 강화한다. 굴리는 것은 서버다. */
export default function Forge({ character, onChange }: Props) {
  const forgings = forgingsOf(character)

  return (
    <section className="box forge" aria-label="무기 강화">
      <h2>무기 강화</h2>
      <blockquote>“무기는 거짓말을 안 해. 주인이 하지.”</blockquote>
      {forgings.length === 0 && <p>무기를 사면 여기에서 강화할 수 있어요.</p>}
      {forgings.map((forging) => <ForgeItem key={forging.kind} forging={forging} character={character} onChange={onChange} />)}
    </section>
  )
}

type ItemProps = Props & { forging: Forging }

function ForgeItem({ forging: { kind, step, ready }, character, onChange }: ItemProps) {
  const { wealth } = character
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [asking, setAsking] = useState(false)
  const [struck, setStruck] = useState<Struck | null>(null)
  const [rolling, setRolling] = useState(false)

  // 구르는 동안에는 두드리기 전의 모습을 보여 준다.
  const shown = rolling && struck?.success ? step - 1 : step
  const next = forgeSteps[shown] as (typeof forgeSteps)[number] | undefined
  const now = forged(kind, shown)
  const poor = next && wealth < next.cost

  async function strike() {
    setAsking(false)
    setBusy(true)
    setProblem('')
    try {
      const got = await strikeWeapon(character, kind)
      setStruck(got)
      setRolling(loadDiceSettings().motion && !prefersStill())
      onChange(applyStrike(character, got))
    } catch (error) {
      setProblem(error instanceof Error ? error.message : '강화하지 못했어요. 다시 해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="shop-item" data-struck={struck && !rolling ? (struck.success ? 'success' : 'fail') : undefined}>
      <strong>{now.name}{shown > 0 && <span className="forge-step"> +{shown}</span>}</strong>
      <span className="forge-pips" role="img" aria-label={`강화 ${shown}단계, 최대 ${forgeSteps.length}단계`}>
        {forgeSteps.map((_, i) => <i key={i} data-on={i < shown} />)}
      </span>
      <span>피해 +{now.damage}</span>

      <div aria-live="polite">
        {struck && (rolling
          ? <Rolling onDone={() => setRolling(false)} />
          : (
            <p className="forge-result">
              <strong>{struck.roll} · {struck.success ? '성공' : '실패'}</strong>
              {!struck.success ? '“쇠가 오늘은 말을 안 듣네. 무기는 멀쩡해.”'
                : next ? '“들었어? 소리가 달라졌잖아.”' : '“더는 못 두드려. 내 망치가 부끄러워하거든.”'}
            </p>
          ))}
      </div>

      {problem && <p role="alert">{problem}</p>}

      {!next && !struck && <p>“완벽해. 닦기나 해.”</p>}
      {next && !rolling && (
        <>
          <dl className="forge-next">
            <div><dt>성공 확률</dt><dd>{next.chance}%</dd></div>
            <div><dt>성공하면</dt><dd>재력 -{next.cost}</dd></div>
            <div><dt>실패하면</dt><dd>재력 -{next.fail}</dd></div>
          </dl>
          <span>다음 단계: {next.gain}.</span>
          {asking ? (
            <>
              <p>“될 확률은 {next.chance}%야. 그래도 두드릴까?”</p>
              <div className="two">
                <button type="button" onClick={() => setAsking(false)}>그만두기</button>
                <button type="button" className="primary" onClick={() => void strike()}>두드리기</button>
              </div>
            </>
          ) : (
            <button type="button" disabled={!ready || poor || busy} onClick={() => setAsking(true)}>
              {!ready ? '모험을 하나 끝내면 또 할 수 있어요' : poor ? `재력이 ${next.cost - wealth} 모자라요` : '강화하기'}
            </button>
          )}
        </>
      )}
    </div>
  )
}

/** 결과가 나오기 전에 스쳐 가는 숫자 */
function Rolling({ onDone }: { onDone: () => void }) {
  const [number, setNumber] = useState(50)

  useEffect(() => {
    const spin = setInterval(() => setNumber(Math.floor(Math.random() * 100) + 1), 70)
    return () => clearInterval(spin)
  }, [])

  return (
    <button type="button" className="forge-rolling" aria-label="두드리는 중. 누르면 바로 결과 보기" onClick={onDone} onAnimationEnd={onDone}>
      {number}
    </button>
  )
}
