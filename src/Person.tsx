import { faceOf, type Bond, type BondGain } from './bonds.ts'
import Icon from './Icon.tsx'
import LevelBar from './LevelBar.tsx'
import NpcFace from './NpcFace.tsx'

/** 인물 한 줄. 결과 화면에서는 이번에 오른 양(gain)도 보인다. */
export default function Person(bond: Bond & Partial<Pick<BondGain, 'gain' | 'up'>>) {
  const { name, role, level, exp, next, gain, up = false } = bond
  return (
    <li>
      <NpcFace name={name} face={faceOf(bond)} />
      <div>
        <p><strong>{name}</strong> <small>{role}</small></p>
        <LevelBar exp={exp} next={next} />
        {gain !== undefined && <p><strong className="gained">+{gain}</strong>{up && <span className="tag good">레벨 오름</span>}</p>}
      </div>
      <span className="bond-level" role="img" aria-label={`호감도 레벨 ${level}`}>
        <Icon name="heart" />
        Lv.{level}
      </span>
    </li>
  )
}
