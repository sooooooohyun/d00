import { useState, type SubmitEvent } from 'react'
import { fresh, type Character } from './characters.ts'
import ElementOrder from './ElementOrder.tsx'
import Face from './Face.tsx'
import PointsEditor from './PointsEditor.tsx'
import {
  baseSkills, bestOf, elements, jobs, leftOf, MIND_COST, noPoints, noStats, races, recommendSkills, recommendStats, skills, startGold, stats, totalsOf,
} from './rules.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

/** 추천 배분이 직업을 알아야 해서 룰북과 달리 직업을 능력치보다 먼저 고른다. */
const steps = ['종족', '직업', '능력치', '기능', '이름'] as const

export const CREATE_STEPS = steps.length

const emptyDraft = {
  name: '',
  looks: '',
  race: races[0].name,
  job: jobs[0].name,
  elements: [...elements],
  addedStats: noStats,
  addedSkills: noPoints,
}

type Draft = typeof emptyDraft

const KEY = 'character-draft'

// 새로고침해도 고르던 것이 남는다.
function loadDraft(): Draft {
  try {
    const saved = sessionStorage.getItem(KEY)
    const draft = saved ? (JSON.parse(saved) as Draft) : null
    // 룰이 바뀌어 넣은 점수가 넘치면 처음부터 고른다.
    if (draft && leftOf(draft.addedStats) >= 0 && leftOf(draft.addedSkills) >= 0) return draft
  } catch {
    // 못 읽으면 처음부터 고른다.
  }
  return emptyDraft
}

function saveDraft(draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(KEY, JSON.stringify(draft))
    else sessionStorage.removeItem(KEY)
  } catch {
    // 저장하지 못해도 만드는 데는 문제가 없다.
  }
}

type Props = {
  /** 0부터 센 단계. 뒤로 가기로 앞 단계에 가도록 화면 기록에 둔다. */
  step: number
  onBack: () => void
  onNext: () => void
  onCreate: (character: Character) => void
}

export default function CharacterCreate({ step, onBack, onNext, onCreate }: Props) {
  const [draft, setDraft] = useState(loadDraft)

  const race = races.find((item) => item.name === draft.race)!
  const job = jobs.find((item) => item.name === draft.job)!
  const totals = totalsOf({ ...fresh, ...draft })
  const best = bestOf(job, draft.elements)
  const jobSkills = baseSkills(job, draft.elements, race.base)
  const statsLeft = leftOf(draft.addedStats)
  const skillsLeft = leftOf(draft.addedSkills)
  const name = draft.name.trim()

  function change(next: (old: Draft) => Partial<Draft>) {
    setDraft((old) => {
      const changed = { ...old, ...next(old) }
      saveDraft(changed)
      return changed
    })
  }

  // 막힌 까닭. 빈칸이면 다음으로 갈 수 있다.
  const problem = [
    '',
    '',
    statsLeft > 0 ? '점수를 다 넣어 주세요' : '',
    skillsLeft > 0 ? '점수를 다 넣어 주세요' : '',
    !name ? '이름을 적어 주세요'
      : statsLeft > 0 ? '능력치 점수가 남았어요'
        : skillsLeft > 0 ? '기능 점수가 남았어요' : '',
  ][step]

  const left = step === 2 ? statsLeft : step === 3 ? skillsLeft : null

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (problem) return
    if (step < steps.length - 1) return onNext()
    saveDraft(null)
    onCreate({ ...fresh, ...draft, id: String(Date.now()), name, looks: draft.looks.trim() })
  }

  return (
    <main className="app">
      <ScreenHead title="캐릭터 만들기" onBack={onBack} note={`${step + 1}/${steps.length} ${steps[step]}`} />
      <form className="stack" onSubmit={submit}>
        {step === 0 && (
          <section className="stack" aria-label="종족">
            <h2>종족</h2>
            <p>타고난 능력치가 달라요. 합계는 모두 같아요.</p>
            {races.map((item) => (
              <button
                key={item.name}
                type="button"
                className="choice"
                aria-pressed={item === race}
                onClick={() => change(() => ({ race: item.name }))}
              >
                <strong>{item.name}</strong>
                <span>{item.about}</span>
                <span><b>특징</b> {item.trait}</span>
                <span className="stat-line">
                  {stats.map((stat) => <span key={stat.name}>{stat.name} <b>{item.base[stat.name]}</b></span>)}
                </span>
              </button>
            ))}
          </section>
        )}

        {step === 1 && (
          <section className="stack" aria-label="직업">
            <h2>직업</h2>
            <div className="job-grid">
              {jobs.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={item === job}
                  onClick={() => item !== job && change(() => ({ job: item.name, addedSkills: noPoints }))}
                >
                  <Face name={item.name} job={item.name} />
                  {item.name}
                </button>
              ))}
            </div>
            <div className="box">
              <p>{job.about}.</p>
              <p><span className="tag">능력</span> {job.ability}. {job.effect}. 전투에서 이성치 {MIND_COST}를 써요.</p>
              <ul className="chips" aria-label="잘하는 기능">
                {best.map((skill) => <li key={skill}>{skill} <strong>{jobSkills[skill]}</strong></li>)}
              </ul>
              {(job.hp > 0 || job.mind > 0) && (
                <p>{[job.hp && `체력 +${job.hp}`, job.mind && `이성치 +${job.mind}`].filter(Boolean).join(' · ')}</p>
              )}
            </div>
            {job.name === '마법사' && (
              <ElementOrder order={draft.elements} onChange={(order) => change(() => ({ elements: order, addedSkills: noPoints }))} />
            )}
          </section>
        )}

        {step === 2 && (
          <>
            <PointsEditor
              title="능력치"
              items={stats}
              added={draft.addedStats}
              total={totals.stats}
              empty={noStats}
              recommended={recommendStats(race, job)}
              onChange={(next) => change((old) => ({ addedStats: next(old.addedStats) }))}
            />
            <Vitals hp={totals.hp} mind={totals.mind} />
          </>
        )}

        {step === 3 && (
          <PointsEditor
            title="기능"
            items={skills}
            added={draft.addedSkills}
            total={totals.skills}
            tags={{ [best[0]]: '가장 잘함' }}
            empty={noPoints}
            recommended={recommendSkills(job, draft.elements)}
            onChange={(next) => change((old) => ({ addedSkills: next(old.addedSkills) }))}
          />
        )}

        {step === 4 && (
          <>
            <label className="field">
              <strong>이름</strong>
              <input
                value={draft.name}
                maxLength={10}
                placeholder="10자까지"
                autoComplete="off"
                onChange={(e) => change(() => ({ name: e.target.value }))}
              />
            </label>
            <label className="field">
              <strong>생김새</strong>
              <input
                value={draft.looks}
                maxLength={60}
                placeholder="적지 않아도 돼요. 예: 키가 크고 흉터가 있다"
                autoComplete="off"
                onChange={(e) => change(() => ({ looks: e.target.value }))}
              />
            </label>
            <div className="box hero">
              <Face name={name || race.name} job={job.name} bust />
              <div>
                <strong className="name">{name || '이름'}</strong>
                <p>{race.name} · {job.name}</p>
              </div>
            </div>
            <Vitals hp={totals.hp} mind={totals.mind} />
            <div className="box">
              <p>누구나 재력 0, 맨주먹으로 시작해요. 첫 모험에는 {startGold(0)}골드를 들고 가요.</p>
            </div>
          </>
        )}

        <div className="bottom-bar">
          {left !== null && <span aria-live="polite">남은 점수 <strong>{left}</strong></span>}
          <button type="submit" className="primary" disabled={problem !== ''}>
            {problem || (step === steps.length - 1 ? '만들기' : '다음')}
          </button>
        </div>
      </form>
    </main>
  )
}

function Vitals({ hp, mind }: { hp: number; mind: number }) {
  return (
    <div className="box">
      <p>체력 <strong className="value">{hp}</strong> · 이성치 <strong className="value">{mind}</strong></p>
      <p>체력은 건강과 체격, 이성치는 정신으로 정해져요.</p>
    </div>
  )
}
