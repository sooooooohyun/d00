import { useState } from 'react'
import type { Character } from './characters.ts'
import { canHold, ownedWeapons, recommendWeapon, startGold, totalsOf } from './rules.ts'
import ScreenHead from './ScreenHead.tsx'
import WeaponInfo from './WeaponInfo.tsx'
import './screens.css'

type Props = {
  character: Character
  title: string
  onBack: () => void
  onShop: () => void
  onStart: (weapon: string) => void
  /** 방에 들어가는 중이거나 못 들어간 까닭 */
  busy?: boolean
  problem?: string
}

/** 시작하기 전에 가진 무기나 맨주먹 가운데 하나를 고른다. */
export default function WeaponSelect({ character, title, onBack, onShop, onStart, busy = false, problem = '' }: Props) {
  const totals = totalsOf(character)
  // 산 무기를 앞에, 맨주먹을 맨 끝에 보여 준다.
  const choices = ownedWeapons(character).sort((a, b) => b.price - a.price)
  const recommended = recommendWeapon(character.job, totals).kind
  const [choice, setChoice] = useState('')
  // 아직 안 골랐으면 직업에 어울리는 것, 가진 것, 맨주먹 순서로 골라 둔다.
  const usable = choices.filter((weapon) => canHold(weapon, totals))
  const picked = choice || (usable.find(({ kind }) => kind === recommended) ?? usable[0]).name

  return (
    <main className="app">
      <ScreenHead title="무기 고르기" onBack={onBack} note={title} />
      <div className="stack">
        <p>
          {choices.length === 1 ? '아직 산 무기가 없어서 맨주먹으로 떠나요.' : '하나만 가져가요. 모험 도중에는 바꿀 수 없어요.'}
          {' '}{startGold(character.wealth)}골드로 시작해요.
        </p>
        {choices.map((weapon) => {
          const canUse = canHold(weapon, totals)
          return (
            <button
              key={weapon.name}
              type="button"
              className="choice"
              aria-pressed={weapon.name === picked}
              disabled={!canUse}
              onClick={() => setChoice(weapon.name)}
            >
              <strong>{weapon.name}</strong>
              <WeaponInfo weapon={weapon} totals={totals} />
              {!canUse && <span>내 힘은 {totals.stats.힘}이라 들 수 없어요.</span>}
            </button>
          )
        })}
        <button type="button" onClick={onShop}>무기 사는 곳 (재력 {character.wealth})</button>
        <div className="bottom-bar">
          {problem && <p role="alert" className="field-problem">{problem}</p>}
          <button type="button" className="primary" disabled={busy} onClick={() => onStart(picked)}>
            {picked === '맨주먹' ? '맨주먹으로 떠나기' : `${picked} 들고 떠나기`}
          </button>
        </div>
      </div>
    </main>
  )
}
