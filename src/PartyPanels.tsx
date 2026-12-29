import { useState } from 'react'
import Face from './Face.tsx'
import type { Move, Party, PartyMember } from './play.ts'
import { isResting } from './practice.ts'

type StripProps = { party: Party; disabled: boolean; onSwitch: (id: string) => void }

/** 파티 줄. 누르면 그 캐릭터를 조종한다. */
export function PartyStrip({ party: { now, mine, lap, members }, disabled, onSwitch }: StripProps) {
  return (
    <div className="crew" data-count={members.length} role="group" aria-label={mine ? '파티. 지금 차례인 사람이 표시돼요.' : '파티. 누르면 그 캐릭터를 조종해요.'}>
      {members.map((member) => {
        const { id, name, job, hp, hpMax, mind, mindMax, down, acted } = member
        const note = [id === now && (mine ? '지금 차례' : '지금 조종 중'), id === mine && '나', down && '쓰러짐', lap && acted && '이번에 움직였음'].filter(Boolean).join(', ')
        return (
          <button
            key={id}
            type="button"
            aria-pressed={id === now}
            aria-label={`${name}, 체력 ${hp}/${hpMax}, 이성치 ${mind}/${mindMax}${note && `, ${note}`}`}
            data-down={down}
            disabled={mine ? false : disabled && id !== now}
            data-mine={id === mine}
            onClick={() => { if (!mine && id !== now) onSwitch(id) }}
          >
            <span className="crew-name">
              <Face name={name} job={job} />
              <strong>{name}</strong>
              {lap && acted && !down && <span className="ready">✓</span>}
            </span>
            {down ? <small className="crew-down">쓰러짐</small> : (
              <>
                <Gauge kind="hp" label="체력" value={hp} max={hpMax} />
                <Gauge kind="mind" label="이성" value={mind} max={mindMax} />
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

function Gauge({ kind, label, value, max }: { kind: 'hp' | 'mind'; label: string; value: number; max: number }) {
  return (
    <span className={`gauge ${kind}`}>
      <span className="gauge-label">{label}</span>
      <span className="meter-bar"><span style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} /></span>
      <span>{value}/{max}</span>
    </span>
  )
}

type Asking = '돕기' | '지키기' | '일으키기'

type ToolsProps = {
  party: Party
  /** 지금은 움직일 수 없을 때. 되돌려지면 쓰던 글이 그대로 나온다. */
  hidden: boolean
  /** 종족 카드를 쓰겠다고 눌렀는지. 쓸 수 없는 때면 넘기지 않는다. */
  gift?: { on: boolean; onToggle: () => void }
  onMove: (move: Move) => void
}

/** 동료를 위한 행동. 차례를 쓴다. */
export function PartyTools({ party, hidden, gift, onMove }: ToolsProps) {
  const { now, mine, lap, members, can } = party
  const [asking, setAsking] = useState<Asking | null>(null)
  const [targetId, setTargetId] = useState('')
  const [how, setHow] = useState('')

  if (hidden) return null
  if (isResting(party)) {
    const down = members.find(({ id }) => id === (mine ?? now))?.down
    // 방에서는 내 캐릭터만 움직여서 바꿀 사람이 없다.
    const next = mine ? [] : members.filter((one) => one.id !== now && !one.down && !(lap && one.acted))
    return (
      <div className="crew-tools">
        <p className="crew-rest">{down ? '쓰러져서 말만 할 수 있어요.' : '이번에는 이미 움직였어요.'}{next.length > 0 && ' 누구로 바꿀까요?'}{mine && !down && ' 다른 사람이 움직이길 기다려요.'}</p>
        <div className="crew-buttons">
          {next.map(({ id, name }) => <button key={id} type="button" onClick={() => onMove({ type: '바꾸기', targetId: id })}>{name}</button>)}
        </div>
      </div>
    )
  }

  const ids: Record<Asking, string[]> = { 돕기: can.help, 지키기: can.guard, 일으키기: can.raise }
  const kinds = (Object.keys(ids) as Asking[]).filter((kind) => ids[kind].length > 0)
  if (!kinds.length && !can.pass && !gift) return null

  const targets = asking ? members.filter(({ id }) => ids[asking].includes(id)) : []
  const target = targets.find(({ id }) => id === targetId) ?? (targets.length === 1 ? targets[0] : undefined)

  return (
    <div className="crew-tools">
      <div className="crew-buttons">
        {kinds.map((kind) => (
          <button key={kind} type="button" aria-expanded={asking === kind} onClick={() => setAsking(asking === kind ? null : kind)}>{kind}</button>
        ))}
        {gift && <button type="button" aria-pressed={gift.on} onClick={() => { setAsking(null); gift.onToggle() }}>종족 카드</button>}
        {can.pass && <button type="button" onClick={() => onMove({ type: '넘기기' })}>넘기기</button>}
      </div>
      {asking && targets.length > 0 && (
        <div className="crew-ask" role="group" aria-label={asking}>
          <small>{guides[asking]}</small>
          <div className="extra-row">
            {targets.map((one) => (
              <button
                key={one.id}
                type="button"
                aria-pressed={asking === '지키기' ? undefined : one === target}
                onClick={() => (asking === '지키기' ? onMove({ type: '지키기', targetId: one.id }) : setTargetId(one.id))}
              >
                {one.name}
              </button>
            ))}
          </div>
          {asking === '돕기' && (
            <form
              className="composer-line"
              onSubmit={(event) => {
                event.preventDefault()
                if (target) onMove({ type: '돕기', targetId: target.id, freeText: how.trim() || undefined })
              }}
            >
              <input
                aria-label="어떻게 도울지"
                placeholder="어떻게 도울까요? (비워도 돼요)"
                maxLength={200}
                autoComplete="off"
                value={how}
                onChange={(e) => setHow(e.target.value)}
              />
              <button type="submit" className="primary" disabled={!target}>돕기</button>
            </form>
          )}
          {asking === '일으키기' && target && <RaiseSkills target={target} skills={can.raiseSkills} onMove={onMove} />}
        </div>
      )}
    </div>
  )
}

const guides: Record<Asking, string> = {
  돕기: '누구를 도울까요? 그 동료의 이번 판정이 유리해져요.',
  지키기: '누구를 지킬까요? 이번 라운드에 그 동료가 받을 공격을 대신 받아요.',
  일으키기: '누구를 일으킬까요?',
}

function RaiseSkills({ target, skills, onMove }: { target: PartyMember; skills: Party['can']['raiseSkills']; onMove: (move: Move) => void }) {
  if (!skills.length) {
    return <button type="button" className="primary" onClick={() => onMove({ type: '일으키기', targetId: target.id })}>굴리지 않고 일으키기</button>
  }
  return (
    <div className="extra-row" role="group" aria-label="굴릴 기능">
      {skills.map(({ name, value }) => (
        <button key={name} type="button" className="primary" onClick={() => onMove({ type: '일으키기', targetId: target.id, skill: name })}>{name} {value}</button>
      ))}
    </div>
  )
}
