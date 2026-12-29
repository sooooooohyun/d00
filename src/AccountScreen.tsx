import { useState } from 'react'
import type { Account } from './account.ts'
import LegalLinks from './LegalLinks.tsx'
import GeminiSwitch from './GeminiSwitch.tsx'
import NicknameChange from './NicknameChange.tsx'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = {
  account: Account | null
  onBack: () => void
  onLogout: () => Promise<void>
  onWithdraw: () => Promise<void>
  onRenamed: (account: Account) => void
}

/** 로그아웃과 탈퇴. 탈퇴는 한 번 더 물어보고, 요청을 받아 두지 않고 바로 지운다. */
export default function AccountScreen({ account, onBack, onLogout, onWithdraw, onRenamed }: Props) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setProblem(null)
    try {
      await work()
    } catch (error) {
      setProblem((error as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="app">
      <ScreenHead title="내 계정" onBack={onBack} note={account ? `${account.nickname}#${account.tag}` : undefined} />
      <div className="stack">
        {account && <NicknameChange account={account} onChanged={onRenamed} />}
        {account && <GeminiSwitch />}
        <button type="button" disabled={busy} onClick={() => void run(onLogout)}>로그아웃</button>
        {!asking ? (
          <button type="button" disabled={busy} onClick={() => setAsking(true)}>탈퇴하기</button>
        ) : (
          <div className="box">
            <strong>정말 탈퇴할까요?</strong>
            <p>계정 정보, 캐릭터, 엔딩 기록, 진행한 판이 바로 지워지고 되돌릴 수 없어요. 이 휴대폰에 있는 캐릭터도 함께 지워져요.</p>
            <p>‘이상해요’로 보낸 글은 누가 보냈는지 적어 두지 않아서 남아요. 다른 기기에 남은 캐릭터는 그 기기에서 다음에 캐릭터가 저장될 때 지워져요.</p>
            <button type="button" className="primary" disabled={busy} onClick={() => void run(onWithdraw)}>{busy ? '지우는 중…' : '네, 탈퇴할게요'}</button>
            <button type="button" disabled={busy} onClick={() => setAsking(false)}>그만두기</button>
          </div>
        )}
        <p role="status">{problem}</p>
        <LegalLinks />
      </div>
    </main>
  )
}
