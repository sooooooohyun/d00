import { useEffect, useState, type FormEvent } from 'react'
import { birthProblem, checkAge } from './account.ts'
import { adultHint, getGemini, rememberBirth, type GeminiState } from './gemini.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = { onBack: () => void; onDone: () => void }

/** 처음 가입할 때 생년월일을 서버에 한 번 보여 준다. 화면에도 서버에도 적어 두지 않는다. */
export default function Birth({ onBack, onDone }: Props) {
  const [year, setYear] = useState('')
  const [month, setMonth] = useState('')
  const [day, setDay] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [gemini, setGemini] = useState<GeminiState | null>(null)
  const [agreed, setAgreed] = useState(false)

  useEffect(() => {
    getGemini().then((state) => setGemini(state.live ? state : null)).catch(() => setGemini(null))
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found = birthProblem(year, month, day)
    if ('problem' in found) {
      setProblem(found.problem)
      return
    }
    setChecking(true)
    try {
      await checkAge(found.birth)
      // 동의에 체크한 만 18세 이상만 닉네임을 정한 뒤 제미나이를 켠다. 생년월일은 메모리에만 잠깐 있다. 나이는 서버가 다시 따진다.
      rememberBirth(gemini && agreed && adultHint(found.birth, gemini.minAge) ? found.birth : null)
      // 확인했으니 입력한 값은 바로 지운다.
      setYear('')
      setMonth('')
      setDay('')
      onDone()
    } catch (error) {
      setProblem((error as Error).message)
      setChecking(false)
    }
  }

  const found = birthProblem(year, month, day)
  const birthText = 'birth' in found ? found.birth : ''
  const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max)

  return (
    <main className="app">
      <ScreenHead title="나이 확인" onBack={onBack} />
      <form className="stack" onSubmit={(e) => void submit(e)}>
        <fieldset className="birth">
          <legend>생년월일을 알려 주세요.</legend>
          <label className="field">
            <span>년</span>
            <input inputMode="numeric" autoComplete="bday-year" placeholder="2000" value={year} aria-invalid={problem !== null} onChange={(e) => { setYear(digits(e.target.value, 4)); setProblem(null) }} />
          </label>
          <label className="field">
            <span>월</span>
            <input inputMode="numeric" autoComplete="bday-month" placeholder="1" value={month} aria-invalid={problem !== null} onChange={(e) => { setMonth(digits(e.target.value, 2)); setProblem(null) }} />
          </label>
          <label className="field">
            <span>일</span>
            <input inputMode="numeric" autoComplete="bday-day" placeholder="1" value={day} aria-invalid={problem !== null} onChange={(e) => { setDay(digits(e.target.value, 2)); setProblem(null) }} />
          </label>
        </fieldset>
        {gemini && adultHint(birthText, gemini.minAge) && (
          <div className="box">
            <strong>제미나이 (선택)</strong>
            {gemini.notice.map((line) => <p key={line}>{line}</p>)}
            <label>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> 위 안내를 읽었고 제미나이를 켜는 것에 동의해요
            </label>
            <p>체크하지 않아도 가입하고 게임을 끝까지 할 수 있어요.</p>
          </div>
        )}
        <p role="status">{problem ?? '나이만 확인하고, 생년월일은 저장하지 않아요.'}</p>
        <p className="birth-warning">생년월일은 사실대로 적어 주세요. 거짓으로 적어서 생긴 문제의 책임은 본인에게 있어요.</p>
        <button type="submit" className="primary" disabled={!year || !month || !day || checking}>{checking ? '확인하는 중…' : '확인'}</button>
      </form>
    </main>
  )
}
