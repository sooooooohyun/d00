import { useEffect, useState } from 'react'
import type { Account } from './account.ts'
import { getGemini, markGeminiAsked, type GeminiState } from './gemini.ts'
import GeminiSwitch from './GeminiSwitch.tsx'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = { account: Account; onDone: () => void }

/** 서버가 답하지 않으면 여기서 멈추지 않고 게임으로 넘어간다. */
const WAIT_MS = 8000

/** 이미 가입한 계정이 로그인할 때 한 번만 보는 제미나이 안내. 나중에 내 계정에서 언제든 바꿀 수 있다. */
export default function GeminiAsk({ account, onDone }: Props) {
  const [state, setState] = useState<GeminiState | null>(null)

  function finish() {
    markGeminiAsked(account)
    onDone()
  }

  useEffect(() => {
    let over = false
    const timer = setTimeout(() => { if (!over) { over = true; onDone() } }, WAIT_MS)
    getGemini()
      .then((found) => {
        if (over) return
        over = true
        clearTimeout(timer)
        // 이미 켜 있거나 서버가 쓰지 않게 해 둔 계정(관리자 등)에게는 묻지 않는다.
        if (!found.live || found.on || found.quiet) { if (found.on) markGeminiAsked(account); onDone(); return }
        setState(found)
      })
      .catch(() => { if (!over) { over = true; clearTimeout(timer); onDone() } })
    return () => { over = true; clearTimeout(timer) }
    // 한 번만 불러온다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 다 불러오기 전에는 안내도 버튼도 보이지 않는다.
  if (!state) {
    return (
      <main className="app">
        <p role="status">불러오는 중…</p>
      </main>
    )
  }

  return (
    <main className="app">
      <ScreenHead title="제미나이 켜 볼까요?" onBack={finish} />
      <div className="stack">
        <p>안 켜도 게임은 똑같이 할 수 있어요. 내 계정에서 언제든 바꿀 수 있어요.</p>
        <GeminiSwitch startOpen initial={state} onTurnedOn={finish} />
        <button type="button" onClick={finish}>지금은 안 켤래요</button>
      </div>
    </main>
  )
}
