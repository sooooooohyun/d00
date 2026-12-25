import { useState } from 'react'
import type { Character } from './characters.ts'
import { reallocate } from './growth.ts'
import PointsEditor from './PointsEditor.tsx'
import {
  bestOf, jobs, leftOf, noPoints, noStats, races, recommendSkills, recommendStats, skills, stats, totalsOf,
} from './rules.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = { character: Character; onBack: () => void; onDone: (character: Character) => void }

export default function CharacterReallocate({ character, onBack, onDone }: Props) {
  const [addedStats, setAddedStats] = useState(noStats)
  const [addedSkills, setAddedSkills] = useState(noPoints)
  const race = races.find((item) => item.name === character.race)!
  const job = jobs.find((item) => item.name === character.job)!
  const next = reallocate(character, addedStats, addedSkills)
  const totals = totalsOf(next)
  const left = leftOf(addedStats) + leftOf(addedSkills)

  return (
    <main className="app">
      <ScreenHead title="다시 배분하기" onBack={onBack} note={character.name} />
      <div className="stack">
        <p>완료를 누르면 쓴 경험치({character.expSpent})를 돌려받아요. 그 전에 나가면 바뀌지 않아요.</p>
        <PointsEditor
          title="능력치"
          items={stats}
          added={addedStats}
          total={totals.stats}
          empty={noStats}
          recommended={recommendStats(race, job)}
          onChange={setAddedStats}
        />
        <PointsEditor
          title="기능"
          items={skills}
          added={addedSkills}
          total={totals.skills}
          tags={{ [bestOf(job, character.elements)[0]]: '가장 잘함' }}
          empty={noPoints}
          recommended={recommendSkills(job, character.elements)}
          onChange={setAddedSkills}
        />
        <div className="bottom-bar">
          <span aria-live="polite">
            능력치 <strong>{leftOf(addedStats)}</strong> · 기능 <strong>{leftOf(addedSkills)}</strong> 남음
          </span>
          <button type="button" className="primary" disabled={left !== 0} onClick={() => onDone(next)}>
            {left > 0 ? '다 넣어 주세요' : '완료'}
          </button>
        </div>
      </div>
    </main>
  )
}
