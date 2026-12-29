import { useEffect, useState } from 'react'
import { birthProblem } from './account.ts'
import { getGemini, turnOffGemini, turnOnGemini, type GeminiState } from './gemini.ts'

/** 내 계정 화면에 넣는 제미나이 스위치. 서버가 아직 켜 두지 않았으면(live가 false) 보이지 않는다. */
export default function GeminiSwitch({ startOpen = false, onTurnedOn }: { startOpen?: boolean; onTurnedOn?: () => void }) {
  const [state, setState] = useState<GeminiState | null>(null)
  const [opening, setOpening] = useState(startOpen)
  const [birth, setBirth] = useState({ year: '', month: '', day: '' })
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    getGemini().then(setState).catch(() => setState(null))
  }, [])

  if (!state || (!state.live && !state.on)) return null

  async function change(work: () => Promise<{ on: boolean }>) {
    setBusy(true)
    setProblem(null)
    try {
      const { on } = await work()
      if (on) onTurnedOn?.()
      setState((now) => (now ? { ...now, on } : now))
      setOpening(false)
      setAgreed(false)
      setBirth({ year: '', month: '', day: '' })
    } catch (error) {
      setProblem((error as Error).message)
    }
    setBusy(false)
  }

  function turnOn() {
    if (!state) return
    const found = birthProblem(birth.year, birth.month, birth.day)
    if ('problem' in found) return setProblem(found.problem)
    void change(() => turnOnGemini(found.birth, state.terms))
  }

  if (state.on) {
    return (
      <div className="box">
        <strong>제미나이 켜짐</strong>
        <p>규칙 GM이 알아듣지 못한 말을 구글의 AI가 봐 줘요. 끄면 바로 규칙 GM이 이어서 대답해요.</p>
        <button type="button" disabled={busy} onClick={() => void change(turnOffGemini)}>끄기</button>
        <p role="status">{problem}</p>
      </div>
    )
  }

  return (
    <div className="box">
      <strong>제미나이 (꺼짐)</strong>
      {!opening ? (
        <button type="button" disabled={busy} onClick={() => setOpening(true)}>켜 보기</button>
      ) : (
        <>
          {state.notice.map((line) => <p key={line}>{line}</p>)}
          <div className="row">
            {(['year', 'month', 'day'] as const).map((part) => (
              <input
                key={part}
                inputMode="numeric"
                maxLength={part === 'year' ? 4 : 2}
                placeholder={part === 'year' ? '년' : part === 'month' ? '월' : '일'}
                aria-label={part === 'year' ? '태어난 해' : part === 'month' ? '태어난 달' : '태어난 날'}
                value={birth[part]}
                onChange={(event) => setBirth({ ...birth, [part]: event.target.value.replace(/\D/g, '') })}
              />
            ))}
          </div>
          <label>
            <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} /> 위 안내를 읽었고 동의해요
          </label>
          <button type="button" className="primary" disabled={busy || !agreed} onClick={turnOn}>{busy ? '확인 중…' : `만 ${state.minAge}세 이상이에요, 켜기`}</button>
          <button type="button" disabled={busy} onClick={() => setOpening(false)}>그만두기</button>
        </>
      )}
      <p role="status">{problem}</p>
    </div>
  )
}
