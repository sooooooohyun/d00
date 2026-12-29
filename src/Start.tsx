import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Account } from './account.ts'
import { showGoogleButton } from './google.ts'
import { currentTheme, onThemeChange } from './theme.ts'
import LegalLinks from './LegalLinks.tsx'
import ThemeButton from './ThemeButton.tsx'
import './screens.css'

type Props = {
  /** 로그인해 있으면 그 계정 */
  account: Account | null
  /** 구글에서 로그인 표를 받아 서버에 확인하는 중 */
  busy: boolean
  problem: string | null
  onToken: (idToken: string) => void
  onEnter: () => void
  onSwitch: () => void
}

export default function Start({ account, busy, problem, onToken, onEnter, onSwitch }: Props) {
  const slot = useRef<HTMLDivElement>(null)
  const dark = useSyncExternalStore(onThemeChange, currentTheme) === 'dark'
  const [broken, setBroken] = useState<string | null>(null)
  const needsButton = !account

  useEffect(() => {
    if (!needsButton || !slot.current) return
    showGoogleButton(slot.current, onToken, dark).then(() => setBroken(null), (error: Error) => setBroken(error.message))
  }, [needsButton, dark, onToken])

  return (
    <main className="app start">
      <ThemeButton />
      <div className="start-title">
        <DieArt />
        <h1>d00</h1>
        <p>1d100 판타지 TRPG</p>
      </div>
      <div className="stack">
        {account ? (
          <>
            <button type="button" className="primary" disabled={busy} onClick={onEnter}>{account.nickname}#{account.tag}(으)로 시작</button>
            <button type="button" onClick={onSwitch}>다른 계정으로 로그인</button>
          </>
        ) : (
          <>
            <div className="google-slot" ref={slot} aria-busy={busy} />
            <p role="status">{busy ? '로그인하는 중…' : broken ?? problem ?? '구글 계정으로 로그인하면 처음이어도 바로 시작해요. 구글에서 받는 것은 이메일과 이름뿐이에요.'}</p>
          </>
        )}
        <LegalLinks />
      </div>
    </main>
  )
}

/** 십면체 주사위 두 개(1d100). 00과 0은 100이다. 색은 screens.css의 .die-art에 있다. */
function DieArt() {
  return (
    <svg className="die-art" viewBox="0 0 320 240" aria-hidden="true">
      <ellipse className="die-shadow" cx="164" cy="222" rx="124" ry="9" />
      <g transform="translate(214 128) rotate(12) scale(.74)"><D10 face="0" /></g>
      <g transform="translate(118 116) rotate(-8)"><D10 face="00" /></g>
    </svg>
  )
}

/** 가운데가 (0, 0)인 십면체. 면마다 밝기가 다르다. */
function D10({ face }: { face: string }) {
  return (
    <>
      <path className="die-left" d="M0-100L-88-22V18L-50 28Z" />
      <path className="die-right" d="M0-100L88-22V18L50 28Z" />
      <path className="die-low-left" d="M-88 18L-50 28 0 54V100Z" />
      <path className="die-low-right" d="M88 18L50 28 0 54V100Z" />
      <path className="die-front" d="M0-100L50 28 0 54-50 28Z" />
      <text y="22" textAnchor="middle">{face}</text>
    </>
  )
}
