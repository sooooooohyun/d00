import { fameName, type Fame, type FameGain } from './fame.ts'
import LevelBar from './LevelBar.tsx'

type Props = {
  fame: Fame
  /** 이번 판에서 오른 양. 결과 화면에서만 넘긴다. */
  gained?: Pick<FameGain, 'gain' | 'up'>
}

/** 인지도 레벨과 막대, 좋은 쪽과 나쁜 쪽 */
export default function FameBox({ fame, gained }: Props) {
  const { level, good, bad } = fame
  const { gain, up = false } = gained ?? {}
  const all = good + bad
  return (
    <section className="box fame" aria-label="인지도">
      <h2>인지도 <span className="value">Lv.{level}</span> <small>{fameName(fame)}</small>{up && <span className="tag good">레벨 오름</span>}</h2>
      <LevelBar {...fame} />
      <div className="fame-sides">
        <span>좋은 쪽 <strong>{good}</strong>{gain && gain.good > 0 && <strong className="gained"> +{gain.good}</strong>}</span>
        <span className="fame-balance" aria-hidden="true">
          {all > 0 && <><i style={{ flexGrow: good }} /><i style={{ flexGrow: bad }} /></>}
        </span>
        <span>나쁜 쪽 <strong>{bad}</strong>{gain && gain.bad > 0 && <strong className="gained"> +{gain.bad}</strong>}</span>
      </div>
    </section>
  )
}
