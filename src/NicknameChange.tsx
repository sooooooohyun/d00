import { useState, type FormEvent } from 'react'
import { changeNickname, MAX_NICKNAME, nicknameProblem, tidyNickname, type Account } from './account.ts'
import './screens.css'

type Props = { account: Account; onChanged: (account: Account) => void }

/** 내 계정 화면에서 닉네임을 바꾼다. 규칙은 가입할 때와 같고, 뒤의 숫자는 겹칠 때만 새로 받는다. */
export default function NicknameChange({ account, onChanged }: Props) {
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
      const changed = await changeNickname(nickname)
      onChanged(changed)
      setTyped('')
      setProblem(`${changed.nickname}#${changed.tag}(으)로 바꿨어요.`)
    } catch (error) {
      setProblem((error as Error).message)
    }
    setSaving(false)
  }

  return (
    <form className="box" onSubmit={(e) => void submit(e)}>
      <label className="field">
        <span>닉네임 바꾸기 (지금 {account.nickname}#{account.tag})</span>
        <input
          value={typed}
          autoComplete="nickname"
          placeholder={`2~${MAX_NICKNAME}자`}
          aria-invalid={problem !== null && nicknameProblem(nickname) !== null}
          onChange={(e) => { setTyped(e.target.value); setProblem(null) }}
        />
      </label>
      <p role="status">{problem ?? '뒤의 숫자는 되도록 그대로 두고, 겹칠 때만 새로 받아요. 방에 있는 동안은 바꿀 수 없어요.'}</p>
      <button type="submit" disabled={!nickname || saving}>{saving ? '바꾸는 중…' : '바꾸기'}</button>
    </form>
  )
}
