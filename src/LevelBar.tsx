/** 이번 레벨에서 모은 만큼 차는 막대. 인지도와 호감도가 같이 쓴다. next가 null이면 가장 높은 레벨이다. */
export default function LevelBar({ exp, next }: { exp: number; next: number | null }) {
  return (
    <>
      <span className="level-bar" aria-hidden="true"><i style={{ width: `${next === null ? 100 : Math.min(100, (exp / next) * 100)}%` }} /></span>
      <small>{next === null ? '가장 높은 레벨이에요' : `경험치 ${exp}/${next}`}</small>
    </>
  )
}
