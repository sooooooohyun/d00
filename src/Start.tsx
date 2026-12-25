import ThemeButton from './ThemeButton.tsx'
import './screens.css'

export default function Start({ onEnter }: { onEnter: () => void }) {
  return (
    <main className="app start">
      <ThemeButton />
      <div className="start-title">
        <DieArt />
        <h1>d00</h1>
        <p>1d100 판타지 TRPG</p>
      </div>
      <div className="stack">
        <button type="button" className="primary" onClick={onEnter}>로그인</button>
        <button type="button" onClick={onEnter}>회원가입</button>
        <p className="temp-note">임시 버튼이에요. 아직 구글에 연결되지 않아 누르면 바로 넘어가요.</p>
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
