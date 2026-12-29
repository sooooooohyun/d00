import { useState, type FormEvent } from 'react'
import { MAX_NICKNAME, nicknameProblem, saveNickname, tidyNickname, type Account } from './account.ts'
import { applyPendingGemini } from './gemini.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = { onBack: () => void; onDone: (account: Account) => void }

/** 처음 들어올 때 한 번 닉네임을 정한다. */
export default function Nickname({ onBack, onDone }: Props) {
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const nickname = tidyNickname(typed)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found = nicknameProblem(nickname)
    setProblem(found)
    if (found) return
    setSaving(true)
    try {
      const account = await saveNickname(nickname)
      // 나이 확인에서 제미나이 동의에 체크했으면 계정이 생긴 지금 켠다. 못 켜도 가입은 그대로다.
      await applyPendingGemini()
      onDone(account)
    } catch (error) {
      setProblem((error as Error).message)
      setSaving(false)
    }
  }

  return (
    <main className="app">
      <ScreenHead title="닉네임 정하기" onBack={onBack} />
      <form className="stack" onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span>다른 플레이어에게 보일 이름이에요.</span>
          <input
            value={typed}
            autoComplete="nickname"
            placeholder={`2~${MAX_NICKNAME}자`}
            aria-invalid={problem !== null}
            aria-describedby="nickname-help"
            onChange={(e) => { setTyped(e.target.value); setProblem(null) }}
          />
        </label>
        <p id="nickname-help" role="status">
          {problem ?? <>겹쳐도 괜찮아요. 뒤에 숫자 네 자리가 붙어요. 예: <strong>{nickname || '닉네임'}#0000</strong></>}
        </p>
        <button type="submit" className="primary" disabled={!nickname || saving}>{saving ? '정하는 중…' : '정하기'}</button>
      </form>
    </main>
  )
}
