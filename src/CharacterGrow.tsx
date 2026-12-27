import type { Character } from './characters.ts'
import Face from './Face.tsx'
import { fameOf } from './fame.ts'
import FameBox from './FameBox.tsx'
import { groupsOf } from './groups.ts'
import MadeGrow from './MadeGrow.tsx'
import { useMadeBook } from './useMadeBook.ts'
import { MAX_SKILL, MAX_VITAL_UPS, raiseSkill, raiseVital, skillCost, titleOf, VITAL_COST } from './growth.ts'
import { rumorOf, skills, stats, TOTAL_POINTS, totalsOf } from './rules.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = {
  character: Character
  onBack: () => void
  onChange: (character: Character) => void
  onReallocate: () => void
}

export default function CharacterGrow({ character, onBack, onChange, onReallocate }: Props) {
  const { exp, expTotal, expSpent } = character
  const vitalUps = character.hpUps + character.mindUps
  const totals = totalsOf(character)
  const fame = fameOf(character)
  const madeBook = useMadeBook(character)

  return (
    <main className="app">
      <ScreenHead title="성장" onBack={onBack} />
      <div className="stack">
        <div className="box hero">
          <Face name={character.name} job={character.job} bust />
          <div>
            <strong className="name">{character.name}</strong>
            <p>{character.race} · {character.job} · {titleOf(character)}</p>
            <p>지금까지 받은 경험치 {expTotal}</p>
          </div>
        </div>

        <section className="box" aria-label="능력치">
          <h2>능력치</h2>
          <ul className="chips">
            {stats.map(({ name }) => <li key={name}>{name} <strong>{totals.stats[name]}</strong></li>)}
          </ul>
          <p>재력 <strong className="value">{character.wealth}</strong> · 시나리오에서 얻고, 무기를 사면 깎여요.</p>
          <p>평판 <strong className="value">{character.reputation}</strong> · {rumorOf(character.reputation)}</p>
          <p>능력치는 타고난 것이라 경험치로 올릴 수 없어요.</p>
        </section>

        {fame && <FameBox fame={fame} />}

        <section className="stack" aria-label="기능">
          <h2>기능</h2>
          <p>경험치를 써서 1씩 올려요. {MAX_SKILL}에서 멈춰요.</p>
          {groupsOf(skills).map(({ group, members }) => (
            <ul key={group} className="skill-list grow-list" aria-label={group}>
              <li className="group-name">{group}</li>
              {members.map(({ name, use }) => {
                const value = totals.skills[name]
                return (
                  <li key={name}>
                    <div>
                      <strong>{name} <span className="value">{value}</span></strong>
                      <small>{use}</small>
                    </div>
                    <GrowButton
                      label={`${name} 1 올리기`}
                      step={1}
                      cost={value >= MAX_SKILL ? null : skillCost(value)}
                      exp={exp}
                      onClick={() => onChange(raiseSkill(character, name))}
                    />
                  </li>
                )
              })}
            </ul>
          ))}
        </section>

        {madeBook && <MadeGrow character={character} book={madeBook} onChange={onChange} />}

        <section className="stack" aria-label="최대 체력과 이성치">
          <h2>최대 체력과 이성치</h2>
          <p>둘을 합쳐 {MAX_VITAL_UPS}번까지 올릴 수 있어요. 지금 {vitalUps}번 올렸어요.</p>
          <ul className="skill-list grow-list">
            {([['hp', '체력', 2], ['mind', '이성치', 5]] as const).map(([key, label, step]) => (
              <li key={key}>
                <strong>{label} <span className="value">{totals[key]}</span></strong>
                <GrowButton
                  label={`${label} ${step} 올리기`}
                  step={step}
                  cost={vitalUps >= MAX_VITAL_UPS ? null : VITAL_COST}
                  exp={exp}
                  onClick={() => onChange(raiseVital(character, key))}
                />
              </li>
            ))}
          </ul>
        </section>

        <div className="box">
          <strong>다시 배분하기</strong>
          <p>능력치 {TOTAL_POINTS}점, 기능 {TOTAL_POINTS}점, 쓴 경험치({expSpent})를 모두 돌려받아 새로 나눠요. 종족, 직업, 재력, 평판, 무기, 대성공으로 오른 값은 그대로예요.</p>
          <button type="button" onClick={onReallocate}>다시 배분하기</button>
        </div>

        <div className="bottom-bar">
          <p aria-live="polite">남은 경험치 <strong>{exp}</strong></p>
        </div>
      </div>
    </main>
  )
}

/** cost가 null이면 더 올릴 수 없다. */
type GrowButtonProps = { label: string; step: number; cost: number | null; exp: number; onClick: () => void }

function GrowButton({ label, step, cost, exp, onClick }: GrowButtonProps) {
  if (cost === null) return <button type="button" disabled>최고</button>
  return (
    <button
      type="button"
      className="grow"
      aria-label={`${label}, 경험치 ${cost}`}
      disabled={exp < cost}
      onClick={onClick}
    >
      +{step}
      <small>경험치 {cost}</small>
    </button>
  )
}
