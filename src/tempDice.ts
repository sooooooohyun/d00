// 임시: 서버를 연결하면 이 파일은 지우고 backend가 굴린 값을 쓴다.
import type { Entry } from './sampleSession.ts'

/** 1~100이 모두 같은 확률로 나온다. */
export function rollD100(): number {
  const box = new Uint8Array(1)
  // 200 이상을 버려야 앞쪽 숫자가 더 자주 나오지 않는다.
  do crypto.getRandomValues(box)
  while (box[0] >= 200)
  return (box[0] % 100) + 1
}

/** 룰북의 판정 단계 */
export function judge(skill: number, roll: number): NonNullable<Entry['result']> {
  if (roll === 1) return '대성공'
  if (roll >= (skill >= 50 ? 100 : 96)) return '대실패'
  if (roll <= Math.floor(skill / 5)) return '극단적 성공'
  if (roll <= Math.floor(skill / 2)) return '어려운 성공'
  if (roll <= skill) return '보통 성공'
  return '실패'
}
