import type { Account } from './account.ts'
import { markGeminiAsked } from './gemini.ts'
import GeminiSwitch from './GeminiSwitch.tsx'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = { account: Account; onDone: () => void }

/** 이미 가입한 계정이 로그인할 때 한 번만 보는 제미나이 안내. 나중에 내 계정에서 언제든 바꿀 수 있다. */
export default function GeminiAsk({ account, onDone }: Props) {
  function finish() {
    markGeminiAsked(account)
    onDone()
  }

  return (
    <main className="app">
      <ScreenHead title="제미나이 켜 볼까요?" onBack={finish} />
      <div className="stack">
        <p>안 켜도 게임은 똑같이 할 수 있어요. 내 계정에서 언제든 바꿀 수 있어요.</p>
        <GeminiSwitch startOpen onTurnedOn={finish} />
        <button type="button" onClick={finish}>지금은 안 켤래요</button>
      </div>
    </main>
  )
}
