import { useEffect, useRef, useState } from 'react'
import ReportTerms from './ReportTerms.tsx'
import { NOTE_MAX, reportAgreed } from './report.ts'
import type { Entry } from './sampleSession.ts'

type Props = {
  entry: Entry
  /** 보내고, 못 보냈으면 그 까닭을 돌려준다. */
  onSend: (note: string) => Promise<string | null>
  onClose: () => void
}

/** 보내기 전에 한 번 묻는다. 보내기를 눌러야 서버로 간다. */
export default function Report({ entry, onSend, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState('')
  const [sent, setSent] = useState(false)
  // 이미 동의한 계정이면 체크 없이 보낼 수 있다(바로 보내기가 실패했을 때 이 창이 열린다).
  const [agreed, setAgreed] = useState(reportAgreed)
  const first = !reportAgreed()

  useEffect(() => { dialog.current?.showModal() }, [])

  async function send() {
    if (sending || !agreed) return
    setSending(true)
    setProblem('')
    const failed = await onSend(note)
    setSending(false)
    if (failed) setProblem(failed)
    else setSent(true)
  }

  return (
    <dialog
      ref={dialog}
      className="shop report"
      aria-label="이상해요"
      onCancel={(event) => { event.preventDefault(); if (!sending) onClose() }}
      onClick={(event) => { if (event.target === dialog.current && !sending) onClose() }}
    >
      <div className="shop-box">
        <header>
          <h2>이상해요</h2>
          <button type="button" className="icon-button" aria-label="닫기" disabled={sending} onClick={onClose}>✕</button>
        </header>
        {sent ? (
          <>
            <p className="report-done" role="status">보냈어요. 알려 줘서 고마워요!</p>
            <footer><button type="button" className="primary" onClick={onClose}>닫기</button></footer>
          </>
        ) : (
          <>
            <p>이 말을 저장해서 GM 학습에 써요. 보낼까요?</p>
            <blockquote>{entry.speaker && entry.npc ? `${entry.speaker}: ` : ''}{entry.text}</blockquote>
            <label>
              맥락 적기 (선택)
              <textarea
                value={note}
                placeholder="예: 밧줄을 나무에 묶으려던 거였어요"
                maxLength={NOTE_MAX}
                rows={2}
                disabled={sending}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            <small>이 말과 앞뒤 대화가 함께 가요.</small>
            {first && (
              <>
                <ReportTerms />
                <label>
                  <input type="checkbox" checked={agreed} disabled={sending} onChange={(event) => setAgreed(event.target.checked)} /> 위 내용에 동의해요. 다음부터는 누르면 바로 보내요.
                </label>
              </>
            )}
            {problem && <p className="report-problem" role="alert">{problem}</p>}
            <footer>
              <button type="button" disabled={sending} onClick={onClose}>취소</button>
              <button type="button" className="primary" disabled={sending || !agreed} onClick={() => void send()}>
                {sending ? '보내는 중…' : problem ? '다시 보내기' : '보내기'}
              </button>
            </footer>
          </>
        )}
      </div>
    </dialog>
  )
}
