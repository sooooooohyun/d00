import { useState } from 'react'
import type { Character } from './characters.ts'
import { FORGE_OPEN } from './forge.ts'
import Forge from './Forge.tsx'
import { cannotBuy } from './growth.ts'
import { recommendWeapon, startGold, totalsOf, weaponKinds } from './rules.ts'
import ScreenHead from './ScreenHead.tsx'
import WeaponInfo from './WeaponInfo.tsx'
import './screens.css'

type Props = { character: Character; onBack: () => void; onBuy: (weapon: string) => void; onChange: (changed: Character) => void }

/** 재력을 깎아 무기를 산다. 산 무기는 계속 갖고 되팔 수 없다. */
export default function WeaponShop({ character, onBack, onBuy, onChange }: Props) {
  const [asking, setAsking] = useState('')
  const { wealth } = character
  const totals = totalsOf(character)
  const recommended = recommendWeapon(character.job, totals).kind

  return (
    <main className="app">
      <ScreenHead title={FORGE_OPEN ? '대장간' : '무기 사는 곳'} onBack={onBack} note={character.name} />
      <div className="stack">
        <div className="box" aria-live="polite">
          <h2>재력 <span className="value">{wealth}</span></h2>
          <p>다음 모험은 {startGold(wealth)}골드로 시작해요. 무기를 사면 재력이 깎여서 시작 골드도 줄어요.</p>
        </div>
        {FORGE_OPEN && !character.play && <Forge character={character} onChange={onChange} />}
        {weaponKinds.map(({ kind, items }) => (
          <section key={kind} className="box" aria-label={kind}>
            <h2>{kind}{kind === recommended && <span className="tag">추천</span>}</h2>
            {(FORGE_OPEN ? items.slice(0, 1) : items).map((weapon) => {
              const { name, price } = weapon
              const owned = Boolean(character.forge?.[kind]) || character.weapons.includes(name)
              const problem = cannotBuy(character, name)
              return (
                <div key={name} className="shop-item">
                  {/* 등급이 없는 무기는 이름이 분류와 같아서 다시 쓰지 않는다. */}
                  {name !== kind && <strong>{name}</strong>}
                  <WeaponInfo weapon={weapon} totals={totals} />
                  {asking !== name && (
                    <button type="button" disabled={problem !== null} onClick={() => setAsking(name)}>
                      {owned ? problem : `재력 ${price}${problem === null ? ' 내고 사기' : ` · ${problem}`}`}
                    </button>
                  )}
                  {asking === name && (
                    <>
                      <p>
                        재력 {wealth} → <strong>{wealth - price}</strong>, 다음 시작 골드 {startGold(wealth)} →{' '}
                        <strong>{startGold(wealth - price)}</strong>. 되팔 수 없어요. 살까요?
                      </p>
                      <div className="two">
                        <button type="button" onClick={() => setAsking('')}>취소</button>
                        <button type="button" className="primary" onClick={() => { onBuy(name); setAsking('') }}>사기</button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </main>
  )
}
