import { useEffect, useState } from 'react'
import { birthProblem } from './account.ts'
import ConsentPair from './ConsentPair.tsx'
import { getGemini, setReportConsent, turnOffGemini, turnOnGemini, type GeminiState } from './gemini.ts'
import { agreeReport } from './report.ts'
import ReportTerms from './ReportTerms.tsx'

type Props = { startOpen?: boolean; onTurnedOn?: () => void; initial?: GeminiState }

/** 내 계정 화면의 제미나이와 ‘이상해요’ 동의 스위치. 켜고 끄는 기록은 서버에 있고, 서버가 다시 확인한다. */
export default function GeminiSwitch({ startOpen = false, onTurnedOn, initial }: Props) {
  const [state, setState] = useState<GeminiState | null>(initial ?? null)
  const [opening, setOpening] = useState(startOpen)
  const [birth, setBirth] = useState({ year: '', month: '', day: '' })
  const [geminiOn, setGeminiOn] = useState(false)
  const [reportOn, setReportOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState<string | null>(null)

  useEffect(() => {
    if (initial) return
    getGemini().then(setState).catch((error: Error) => setLoadFailed(error.message))
  }, [initial])

  // 불러오지 못한 것은 숨기지 않고 알린다.
  if (loadFailed) return <p role="status">제미나이 상태를 불러오지 못했어요. ({loadFailed})</p>
  if (!state) return null
  const now = state

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setProblem(null)
    try {
      await work()
    } catch (error) {
      setProblem((error as Error).message)
    }
    setBusy(false)
  }

  function turnOn() {
    // 서버에 만 18세 확인 결과가 있으면 생년월일을 다시 묻지 않는다.
    let sent: string | null = null
    if (!now.adult) {
      const found = birthProblem(birth.year, birth.month, birth.day)
      if ('problem' in found) return setProblem(found.problem)
      sent = found.birth
    }
    void run(async () => {
      if (!now.report) { await setReportConsent(true); agreeReport() }
      await turnOnGemini(sent, now.terms)
      setState({ ...now, on: true, report: true, adult: true })
      setOpening(false)
      setBirth({ year: '', month: '', day: '' })
      onTurnedOn?.()
    })
  }

  const canShowGemini = now.live
  return (
    <>
      <div className="box">
        <strong>제미나이: {now.on ? '켜짐' : '꺼짐'}</strong>
        {!now.live ? (
          <p>지금은 서버에서 쓸 수 없게 해 두었어요.</p>
        ) : now.on ? (
          <>
            <p>규칙 GM이 알아듣지 못한 말을 구글의 AI가 봐 줘요. 끄면 바로 규칙 GM이 이어서 대답해요.</p>
            <button type="button" disabled={busy} onClick={() => void run(async () => { await turnOffGemini(); setState({ ...now, on: false }) })}>끄기</button>
          </>
        ) : !opening ? (
          <button type="button" disabled={busy} onClick={() => { setOpening(true); setReportOn(now.report) }}>켜 보기</button>
        ) : (
          <>
            {!now.adult && (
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
            )}
            {!now.adult && <small>만 {now.minAge}세인지 한 번만 확인하고, 생년월일은 저장하지 않아요.</small>}
            <ConsentPair
              showGemini={canShowGemini}
              notice={now.notice}
              gemini={geminiOn}
              report={reportOn}
              disabled={busy}
              onGemini={setGeminiOn}
              onReport={setReportOn}
            />
            <button type="button" className="primary" disabled={busy || !geminiOn || !reportOn} onClick={turnOn}>{busy ? '확인 중…' : `만 ${now.minAge}세 이상이에요, 켜기`}</button>
            <button type="button" disabled={busy} onClick={() => setOpening(false)}>그만두기</button>
          </>
        )}
      </div>
      <div className="box">
        <strong>‘이상해요’ 보내기 동의: {now.report ? '켜짐' : '꺼짐'}</strong>
        <ReportTerms />
        {now.report ? (
          <>
            {now.live && <small>끄면 제미나이도 함께 꺼져요.</small>}
            <button type="button" disabled={busy} onClick={() => void run(async () => { await setReportConsent(false); setState({ ...now, report: false, on: false }); setOpening(false) })}>끄기</button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => void run(async () => { await setReportConsent(true); agreeReport(); setState({ ...now, report: true }) })}>동의하고 켜기</button>
        )}
        {problem && <p role="alert">{problem}</p>}
      </div>
    </>
  )
}
