import { useEffect, useState, type FormEvent } from 'react'
import { birthProblem, checkAge } from './account.ts'
import LegalLinks from './LegalLinks.tsx'
import ConsentPair from './ConsentPair.tsx'
import { adultHint, getGemini, rememberSignup, type GeminiState } from './gemini.ts'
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
  const [geminiOn, setGeminiOn] = useState(false)
  const [reportOn, setReportOn] = useState(false)
  const [terms, setTerms] = useState(false)

  useEffect(() => {
    getGemini().then(setGemini).catch(() => setGemini(null))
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
      // 체크한 것만 닉네임을 정한 뒤 켠다. 만 18세인지는 서버가 방금 한 나이 확인의 결과로 다시 따진다. 생년월일은 어디에도 남지 않는다.
      const geminiAllowed = Boolean(gemini?.live && !gemini.quiet && adultHint(found.birth, gemini.minAge))
      rememberSignup({ report: reportOn, gemini: geminiAllowed && geminiOn && reportOn })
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
        <ConsentPair
          showGemini={Boolean(gemini?.live && !gemini.quiet && adultHint(birthText, gemini.minAge))}
          notice={gemini?.notice ?? []}
          gemini={geminiOn}
          report={reportOn}
          disabled={checking}
          onGemini={setGeminiOn}
          onReport={setReportOn}
        />
        <div className="box">
          <label>
            <input type="checkbox" checked={terms} disabled={checking} onChange={(e) => setTerms(e.target.checked)} /> 개인정보처리방침과 이용약관에 동의해요 (필수)
          </label>
          <LegalLinks />
        </div>
        <p role="status">{problem ?? '나이만 확인하고, 생년월일은 저장하지 않아요.'}</p>
        <p className="birth-warning">생년월일은 사실대로 적어 주세요. 거짓으로 적어서 생긴 문제의 책임은 본인에게 있어요.</p>
        <button type="submit" className="primary" disabled={!year || !month || !day || !terms || checking}>{checking ? '확인하는 중…' : '확인'}</button>
      </form>
    </main>
  )
}
