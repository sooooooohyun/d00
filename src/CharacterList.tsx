import { useState } from 'react'
import { MAX_CHARACTERS, type Roster } from './characters.ts'
import CurrentPlay from './CurrentPlay.tsx'
import Face from './Face.tsx'
import { titleOf } from './growth.ts'
import { rumorOf, totalsOf } from './rules.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = {
  roster: Roster
  onBack: () => void
  onPick: (id: string) => void
  onGrow: (id: string) => void
  onShop: (id: string) => void
  onDelete: (id: string) => void
  onCreate: () => void
  onContinue: (id: string) => void
  onGiveUp: (id: string) => void
}

export default function CharacterList({ roster, onBack, onPick, onGrow, onShop, onDelete, onCreate, onContinue, onGiveUp }: Props) {
  const [askingId, setAskingId] = useState<string | null>(null)
  const { characters, selectedId } = roster

  return (
    <main className="app">
      <ScreenHead title="내 캐릭터" onBack={onBack} note={`${characters.length}/${MAX_CHARACTERS}`} />
      <p className="temp-note">임시로 이 브라우저에만 저장돼요.</p>
      <div className="stack">
        {characters.map((character) => {
          const { hp, mind, skills } = totalsOf(character)
          return (
          <div key={character.id} className="box">
            <div className="hero">
              <Face name={character.name} job={character.job} bust />
              <div>
                <strong className="name">{character.name}</strong>
                {character.id === selectedId && <span className="tag">지금 쓰는 중</span>}
                <p>{character.race} · {character.job} · {titleOf(character)}</p>
                <p>체력 {hp} · 이성치 {mind} · 재력 {character.wealth}</p>
                <p>평판 {character.reputation} · {rumorOf(character.reputation)}</p>
                <p>무기: {character.weapons.join(', ') || '맨주먹'}</p>
              </div>
            </div>
            <ul className="chips" aria-label="높은 기능">
              {Object.entries(skills)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(([skill, value]) => <li key={skill}>{skill} <strong>{value}</strong></li>)}
            </ul>
            {(character.made?.length ?? 0) > 0 && (
              <ul className="chips made-skills" aria-label="만든 스킬">
                {character.made?.map(({ name }, i) => <li key={`${name}${i}`}>{name}</li>)}
              </ul>
            )}
            {character.play ? (
              <>
                <CurrentPlay
                  character={character}
                  onContinue={() => onContinue(character.id)}
                  onGiveUp={() => onGiveUp(character.id)}
                />
                <p>모험이 끝나면 성장하고 무기를 살 수 있어요.</p>
              </>
            ) : askingId === character.id ? (
              <>
                <p>지우면 되돌릴 수 없어요. 지울까요?</p>
                <div className="two">
                  <button type="button" onClick={() => setAskingId(null)}>취소</button>
                  <button type="button" className="danger" onClick={() => onDelete(character.id)}>지우기</button>
                </div>
              </>
            ) : (
              <div className="actions">
                <button type="button" className="primary" onClick={() => onPick(character.id)}>고르기</button>
                <button type="button" onClick={() => onGrow(character.id)}>성장</button>
                <button type="button" onClick={() => onShop(character.id)}>무기 사기</button>
                <button type="button" onClick={() => setAskingId(character.id)}>삭제</button>
              </div>
            )}
          </div>
          )
        })}
        {characters.length < MAX_CHARACTERS && (
          <button type="button" className="add" onClick={onCreate}>+ 새 캐릭터 만들기</button>
        )}
      </div>
    </main>
  )
}
