import { useState } from 'react'
import { ranksOf, type Hunt, type Track } from './hunt.ts'
import Icon from './Icon.tsx'

/** 남은 해와 지금 순위 한 줄. 누르면 순위판이 펼쳐진다. */
export function HuntBar({ hunt }: { hunt: Hunt }) {
  const [open, setOpen] = useState(false)
  const { sun, best, phase } = hunt
  const ranks = ranksOf(hunt)
  const top = ranks[0]
  const heaviest = Math.max(1, ...ranks.map((rank) => rank.best))

  return (
    <div className="hunt">
      <button type="button" className="hunt-line" aria-expanded={open} aria-label={`순위판. 해 ${sun.left}/${sun.max}, 내 최고 ${best}근, 1등 ${top.best}근`} onClick={() => setOpen(!open)}>
        <span className="hunt-sun">
          <Icon name="sun" />
          {Array.from({ length: sun.max }, (_, i) => <i key={i} data-on={i < sun.left} />)}
        </span>
        <span>내 최고 <strong>{best}근</strong></span>
        <span>1등 <strong>{top.best}근</strong></span>
        <span className="hunt-arrow"><Icon name="next" /></span>
      </button>
      {phase && <p className="hunt-phase">{phase}</p>}
      {open && (
        <div className="hunt-board">
          <h2>사냥 순위</h2>
          <ol>
            {ranks.map(({ name, best: weight, mine, out, place }, i) => (
              <li key={i} data-mine={mine} data-out={out}>
                <span className="hunt-place">{out ? '실격' : `${place}등`}</span>
                <span className="hunt-name">{name}</span>
                <span className="hunt-weight">{weight > 0 ? `${weight}근` : '아직 없음'}</span>
                <span className="hunt-bar"><span style={{ width: `${(weight / heaviest) * 100}%` }} /></span>
              </li>
            ))}
          </ol>
          <small>제일 무거운 한 마리만 순위에 올라가요.</small>
        </div>
      )}
    </div>
  )
}

type TrackProps = { tracks: Track[]; disabled: boolean; onPick: (id: string) => void }

export function TrackPicker({ tracks, disabled, onPick }: TrackProps) {
  return (
    <div className="tracks" role="group" aria-label="쫓을 발자국 고르기">
      <p>어느 발자국을 쫓을까요?</p>
      {tracks.map(({ id, text, angry }) => (
        <button key={id} type="button" data-angry={angry} disabled={disabled} onClick={() => onPick(id)}>
          <Icon name="paw" />
          <span>{text}</span>
          {angry && <small>화난 냄새가 난다.</small>}
        </button>
      ))}
    </div>
  )
}
