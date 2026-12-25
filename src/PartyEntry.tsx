import { useState, type SubmitEvent } from 'react'
import Icon from './Icon.tsx'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

const CODE_LENGTH = 6

type Props = {
  onBack: () => void
  onCreate: () => void
  onJoin: (code: string) => void
  /** 내 컴퓨터의 개발 서버에서만 있다. */
  onPractice?: () => void
}

export default function PartyEntry({ onBack, onCreate, onJoin, onPractice }: Props) {
  const [code, setCode] = useState('')

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (code.length === CODE_LENGTH) onJoin(code)
  }

  return (
    <main className="app">
      <ScreenHead title="함께 하기" onBack={onBack} />
      <div className="stack">
        {onPractice && (
          <button type="button" className="choice" onClick={onPractice}>
            <span className="choice-icon"><Icon name="person" /></span>
            <strong>혼자서 해 보기</strong>
            <span>캐릭터 2~4명을 혼자 번갈아 조종해요. 내 컴퓨터에서만 보여요.</span>
          </button>
        )}
        <button type="button" className="choice" onClick={onCreate}>
          <span className="choice-icon"><Icon name="door" /></span>
          <strong>방 만들기</strong>
          <span>시나리오를 고르고 친구를 불러요.</span>
        </button>
        <form className="box" onSubmit={submit}>
          <label className="field">
            <strong>코드로 입장</strong>
            <input
              className="code-input"
              value={code}
              inputMode="numeric"
              autoComplete="off"
              placeholder="여섯 자리 숫자"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
            />
          </label>
          <button type="submit" className="primary" disabled={code.length !== CODE_LENGTH}>입장</button>
          <p className="temp-note">임시라서 아무 숫자 여섯 자리나 넣어도 들어가져요.</p>
        </form>
      </div>
    </main>
  )
}
