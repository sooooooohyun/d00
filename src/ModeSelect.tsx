import type { Account } from './account.ts'
import type { Character, Mode } from './characters.ts'
import CurrentPlay from './CurrentPlay.tsx'
import Face from './Face.tsx'
import { titleOf } from './growth.ts'
import Icon from './Icon.tsx'
import ScreenHead from './ScreenHead.tsx'
import ThemeButton from './ThemeButton.tsx'
import './screens.css'

type Props = {
  account: Account | null
  /** 모두 지웠으면 없다. */
  character?: Character
  onBack: () => void
  onCharacters: () => void
  onEndings: () => void
  onRulebook: () => void
  onAccount: () => void
  onPick: (mode: Mode) => void
  onContinue: () => void
  onGiveUp: () => void
}

export default function ModeSelect({ account, character, onBack, onCharacters, onEndings, onRulebook, onAccount, onPick, onContinue, onGiveUp }: Props) {
  const canStart = character !== undefined && character.play === null

  return (
    <main className="app">
      <ScreenHead title="어떻게 할까요?" onBack={onBack} note={account ? `${account.nickname}#${account.tag}` : undefined} action={<ThemeButton />} />
      <div className="stack">
        <div className="box hero">
          {character && <Face name={character.name} job={character.job} bust />}
          <div>
            <strong className="name">{character?.name ?? '캐릭터가 없어요'}</strong>
            <p>{character ? `${character.race} · ${character.job} · ${titleOf(character)}` : '먼저 캐릭터를 만들어 주세요.'}</p>
          </div>
          <button type="button" className={character ? undefined : 'primary'} onClick={onCharacters}>{character ? '캐릭터 바꾸기' : '만들러 가기'}</button>
        </div>
        {character?.play && (
          <div className="box">
            <CurrentPlay key={character.id} character={character} onContinue={onContinue} onGiveUp={onGiveUp} />
            <p>다른 캐릭터로 바꾸면 새 모험을 시작할 수 있어요.</p>
          </div>
        )}
        <button type="button" className="choice" disabled={!canStart} onClick={() => onPick('solo')}>
          <span className="choice-icon"><Icon name="person" /></span>
          <strong>혼자 즐기기</strong>
          <span>내 캐릭터 하나로 원할 때 해요.</span>
        </button>
        <button type="button" className="choice" disabled={!canStart} onClick={() => onPick('party')}>
          <span className="choice-icon"><Icon name="people" /></span>
          <strong>함께 하기</strong>
          <span>2~4명이 동시에 모여서 해요.</span>
        </button>
        {character && <button type="button" onClick={onEndings}>엔딩 모음</button>}
        <button type="button" onClick={onRulebook}>룰북</button>
        <button type="button" onClick={onAccount}>내 계정</button>
      </div>
    </main>
  )
}
