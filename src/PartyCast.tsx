import { useState } from 'react'
import type { Character } from './characters.ts'
import Face from './Face.tsx'
import { practiceMates } from './play.ts'
import type { Cast } from './practice.ts'
import { canHold, ownedWeapons, recommendWeapon, totalsOf } from './rules.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = {
  characters: Character[]
  /** 지금 쓰는 캐릭터. 처음부터 골라 둔다. */
  selectedId: string | null
  title: string
  players: { min: number; max: number }
  onBack: () => void
  onStart: (cast: Cast) => void
}

/** 혼자서 조종할 캐릭터들과 저마다의 무기를 고른다. */
export default function PartyCast({ characters, selectedId, title, players: { min, max }, onBack, onStart }: Props) {
  const [mates] = useState(practiceMates)
  const [cast, setCast] = useState<Cast>(() => characters.filter(({ id, play }) => id === selectedId && !play).map(join))
  const ready = cast.length >= min && cast.some(({ characterId }) => characters.some(({ id }) => id === characterId))

  function toggle(character: Character) {
    setCast(cast.some(({ characterId }) => characterId === character.id)
      ? cast.filter(({ characterId }) => characterId !== character.id)
      : [...cast, join(character)])
  }

  function rowOf(character: Character) {
    const order = cast.findIndex(({ characterId }) => characterId === character.id)
    const totals = totalsOf(character)
    const weapons = ownedWeapons(character).filter((weapon) => canHold(weapon, totals))
    return (
      <div key={character.id} className="cast-row" data-picked={order >= 0}>
        <button
          type="button"
          className="cast-pick"
          aria-pressed={order >= 0}
          disabled={character.play !== null || (order < 0 && cast.length >= max)}
          onClick={() => toggle(character)}
        >
          <Face name={character.name} job={character.job} />
          <span>
            <strong>{character.name}</strong>
            <small>{character.play ? `‘${character.play.title}’ 참여 중` : `${character.race} · ${character.job}`}</small>
          </span>
          {order >= 0 && <span className="cast-order" role="img" aria-label={`${order + 1}번째`}>{order + 1}</span>}
        </button>
        {order >= 0 && weapons.length > 1 && (
          <label className="cast-weapon">
            무기
            <select
              value={cast[order].weapon}
              onChange={(e) => setCast(cast.map((one, i) => (i === order ? { ...one, weapon: e.target.value } : one)))}
            >
              {weapons.map(({ name }) => <option key={name}>{name}</option>)}
            </select>
          </label>
        )}
      </div>
    )
  }

  return (
    <main className="app">
      <ScreenHead title="파티 고르기" onBack={onBack} note={title} />
      <div className="stack">
        <p>{min}~{max}명을 고르세요. 고른 순서가 파티 순서이고, 모두 내가 번갈아 조종해요.</p>
        <h2 className="cast-title">내 캐릭터</h2>
        {characters.map(rowOf)}
        <h2 className="cast-title">연습용 동료 <small>경험치와 결과를 저장하지 않아요.</small></h2>
        {mates.map(rowOf)}
        <div className="bottom-bar">
          <button type="button" className="primary" disabled={!ready} onClick={() => onStart(cast)}>
            {ready ? `${cast.length}명으로 떠나기`
              : cast.length < min ? `${min - cast.length}명 더 고르세요` : '내 캐릭터를 한 명은 고르세요'}
          </button>
        </div>
      </div>
    </main>
  )
}

/** 처음에는 무기를 고르는 화면과 같이 직업에 어울리는 것, 가진 것, 맨주먹 순서로 들려 준다. */
function join(character: Character): Cast[number] {
  const totals = totalsOf(character)
  const usable = ownedWeapons(character).filter((weapon) => canHold(weapon, totals)).sort((a, b) => b.price - a.price)
  const recommended = recommendWeapon(character.job, totals).kind
  return { characterId: character.id, weapon: (usable.find(({ kind }) => kind === recommended) ?? usable[0]).name }
}
