import { useState } from 'react'
import type { Move, PlayState } from './play.ts'
import { MIND_COST } from './rules.ts'
import { suggestionsOf } from './suggestions.ts'

type PanelProps = { state: PlayState; disabled: boolean; onMove: (move: Move) => void }

/** 추천을 누르면 나오는 행동과 생각하기, 쉬기 */
export function ActionPanel({ state, disabled, focus, gift = false, done, onMove }: PanelProps & { focus: boolean; gift?: boolean; done: string[] }) {
  // 펼친 줄: 기능이 여럿인 행동의 id나 '증거'
  const [opened, setOpened] = useState('')
  const { can } = state
  const { actions, showEvidence } = suggestionsOf(state, done, gift)
  const extras = gift ? [] : [
    can.recall && { type: '떠올리기' as const, label: '떠올리기', about: '아는 것 떠올리기' },
    can.insight && { type: '번뜩임' as const, label: '번뜩임', about: '번뜩임 (한 판에 한 번)' },
    can.rest && { type: '쉬기' as const, label: '쉬기', about: '쉬기' },
  ].filter((extra) => extra !== false)

  function act(id: string, skill: string) {
    onMove({ type: '행동', targetId: id, skill, focus: skill !== '' && focus, ...(gift && { gift }) })
  }

  return (
    <div className="action-panel">
      {showEvidence && state.evidence && (
        <div className="suggestion">
          <button type="button" aria-expanded={opened === '증거'} onClick={() => setOpened(opened === '증거' ? '' : '증거')}>
            <span>{state.evidence.to}에게 증거 내밀기</span>
            <small>증거 {state.evidence.cards.length}장</small>
          </button>
          {opened === '증거' && (
            <EvidencePicker evidence={state.evidence} state={state} disabled={disabled} focus={focus} onMove={onMove} />
          )}
        </div>
      )}
      {actions.map(({ id, label, line = label, checks, price = 0 }) => {
        // 종족 카드를 쓰면 굴리지 않으므로 기능을 고르지 않는다.
        const several = checks.length > 1 && !gift
        const about = [price > 0 && `${price}골드`, ...(gift ? ['굴리지 않음'] : checks.map(({ name, value }) => (several ? name : `${name} ${value}`)))]
        return (
          <div key={id} className="suggestion">
            <button
              type="button"
              disabled={disabled}
              aria-expanded={several ? opened === id : undefined}
              onClick={() => (several ? setOpened(opened === id ? '' : id) : act(id, checks[0]?.name ?? ''))}
            >
              <span>{line}</span>
              <small>{about.filter(Boolean).join(' · ')}</small>
            </button>
            {several && opened === id && (
              <div className="skill-picks" role="group" aria-label={`${line}: 굴릴 기능`}>
                {checks.map(({ name, value }) => (
                  <button key={name} type="button" disabled={disabled} onClick={() => act(id, name)}>{name} {value}</button>
                ))}
              </div>
            )}
          </div>
        )
      })}
      {!showEvidence && actions.length === 0 && <p className="entry-notice">{gift ? '종족 카드를 쓸 수 있는 추천이 없어요. 직접 써 보세요.' : '지금은 추천할 행동이 없어요. 직접 써 보세요.'}</p>}
      {extras.length > 0 && (
        <div className="extra-row small-picks">
          {extras.map(({ type, label, about }) => (
            <button key={type} type="button" aria-label={about} title={about} disabled={disabled} onClick={() => onMove({ type })}>{label}</button>
          ))}
        </div>
      )}
    </div>
  )
}

type EvidenceProps = PanelProps & { focus: boolean; evidence: NonNullable<PlayState['evidence']> }

/** 인물에게 내밀 증거를 고른다. 증거가 모자랄 때만 기능을 굴린다. */
function EvidencePicker({ evidence, state, disabled, focus, onMove }: EvidenceProps) {
  const [chosen, setChosen] = useState<string[]>([])
  const { cards, shown, need, skills } = evidence
  // 이미 낸 카드는 목록에서 빠지므로 남은 것만 센다.
  const picked = chosen.filter((id) => cards.includes(id))
  const enough = shown + picked.length >= need
  const noRoll = enough || state.combat !== null

  function show(skill: string) {
    onMove({ type: '내밀기', cards: picked, skill, focus: skill !== '' && focus })
  }

  return (
    <section className="evidence" aria-label="증거 내밀기">
      <div className="evidence-cards">
        {cards.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={picked.includes(id)}
            disabled={disabled}
            onClick={() => setChosen(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id])}
          >
            {state.handouts.find((handout) => handout.id === id)?.title ?? '증거'}
          </button>
        ))}
      </div>
      <small aria-live="polite">
        {shown > 0 && `이미 보여 준 증거 ${shown}개. `}
        {picked.length === 0 ? '내밀 증거를 고르세요.'
          : noRoll ? '굴리지 않고 바로 내밀어요.'
            : `증거가 ${need - shown - picked.length}개 모자라요. 하나로 설득하려면 기능을 고르세요.`}
      </small>
      {picked.length > 0 && (
        <div className="extra-row">
          {noRoll
            ? <button type="button" className="primary" disabled={disabled} onClick={() => show('')}>내밀기</button>
            : skills.map(({ name, value }) => (
              <button key={name} type="button" disabled={disabled} onClick={() => show(name)}>{name} {value}</button>
            ))}
        </div>
      )}
    </section>
  )
}

/** 싸우지 않고 끝내는 굴리기가 얼마나 되었는지. 추천이 꺼져 있어도 이 방법이 있다는 것을 알린다. */
export function LullBar({ lull, onHelp }: { lull: NonNullable<NonNullable<PlayState['combat']>['lull']>; onHelp?: () => void }) {
  const { ok, need, fails, max } = lull
  return (
    <div className="lull">
      <p>
        싸우지 않고 끝내기
        <small>성공 <strong>{ok}/{need}</strong> · 실패 <strong>{fails}/{max}</strong></small>
      </p>
      {onHelp && <button type="button" onClick={onHelp}>방법 보기</button>}
    </div>
  )
}

type CombatProps = PanelProps & { madeOn?: boolean; front: boolean; onFront: (front: boolean) => void }

/** 적과 공격 버튼. 한 번 누르면 라운드가 끝까지 처리된다. */
export function CombatPanel({ state, disabled, madeOn = false, front, onFront, onMove }: CombatProps) {
  const [pickedEnemy, setPickedEnemy] = useState('')
  const [pickedSkill, setPickedSkill] = useState('')
  if (!state.combat) return null

  const { round, unit = '마리', enemies, attacks, ability, twice = 0 } = state.combat
  const guarded = state.guard?.name
  // 고른 적이 쓰러졌거나 아직 안 골랐으면 체력이 가장 적은 적을 노린다.
  const target = enemies.find(({ id }) => id === pickedEnemy)
    ?? enemies.reduce((weakest, enemy) => (enemy.hp < weakest.hp ? enemy : weakest), enemies[0])
  // 안 골랐으면 가장 높은 기능으로 싸우고, 값이 같으면 든 무기를 쓴다.
  const attack = attacks.find(({ skill }) => skill === pickedSkill)
    ?? attacks.reduce((best, item) => (item.value > best.value || (item.value === best.value && item.skill === '무기') ? item : best), attacks[0])

  function hit(withAbility: boolean) {
    if (attack) onMove({ type: '공격', targetId: target?.id, skill: attack.skill, ability: withAbility })
  }

  return (
    <section className="combat-panel" aria-label="전투">
      <small>전투 {round}라운드{enemies.length > 1 && ` · 적 ${enemies.length}${unit}, 때릴 적을 고르세요`}</small>
      <div className="enemies">
        {enemies.map((enemy) => (
          <button
            key={enemy.id}
            type="button"
            aria-pressed={enemy === target}
            onClick={() => setPickedEnemy(enemy.id)}
          >
            {enemy.name}
            <small>체력 {enemy.hp}/{enemy.hpMax}</small>
            <span className="meter-bar" aria-hidden="true">
              <span style={{ width: `${(enemy.hp / enemy.hpMax) * 100}%` }} />
            </span>
          </button>
        ))}
      </div>
      {guarded && (
        <div className="stand" role="group" aria-label="설 자리">
          <button type="button" aria-pressed={front} onClick={() => onFront(true)}>{guarded} 앞</button>
          <button type="button" aria-pressed={!front} onClick={() => onFront(false)}>옆</button>
          <small>{front ? '적 하나의 공격을 내가 대신 받아요.' : `나는 안 맞지만 적이 모두 ${guarded}에 덤벼요.`}</small>
        </div>
      )}
      <div className="attack-row">
        <select aria-label="공격할 기능" value={attack?.skill} onChange={(e) => setPickedSkill(e.target.value)}>
          {attacks.map(({ skill, value, damage, label }) => (
            <option key={skill} value={skill}>{label && `${label} · `}{skill} {value} · 피해 {damage}</option>
          ))}
        </select>
        <button type="button" className="primary" disabled={disabled} onClick={() => hit(false)}>공격</button>
        <button type="button" disabled={disabled || !ability.ready || madeOn} onClick={() => hit(true)}>
          {ability.name}
          <small>이성치 {MIND_COST}</small>
        </button>
      </div>
      <small>{ability.name}: {ability.effect}</small>
      {twice > 0 && <small>강화한 무기: 맞히면 피해를 두 번 굴릴 수 있어요. <strong>{twice}번</strong> 남음</small>}
    </section>
  )
}

/** GM의 물음. 답하기 전에는 대사만 할 수 있다. */
export function PendingPanel({ pending, disabled, onAnswer }: {
  pending: NonNullable<PlayState['pending']>
  disabled: boolean
  onAnswer: (yes: boolean) => void
}) {
  return (
    <div className="pending-panel" role="group" aria-label="GM의 물음">
      <p aria-live="polite">{pending.text}</p>
      <div className="two">
        <button type="button" disabled={disabled} onClick={() => onAnswer(false)}>{pending.no}</button>
        <button
          type="button"
          className={pending.kind === '되묻기' ? 'primary' : 'danger'}
          disabled={disabled}
          onClick={() => onAnswer(true)}
        >
          {pending.yes}
        </button>
      </div>
    </div>
  )
}
