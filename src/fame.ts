// 룰북의 “인지도”. 얼마나 알려졌는지를 나타내는 레벨이다. 서버가 계산하고 화면은 보여 주기만 한다.
import type { Character } from './characters.ts'

export type Fame = {
  level: number
  /** 이번 레벨에서 모은 경험치와 다음 레벨까지 필요한 경험치. next가 null이면 가장 높은 레벨이다. */
  exp: number
  next: number | null
  /** 좋은 일과 나쁜 일로 알려진 만큼. 둘을 더해 레벨이 정해진다. */
  good: number
  bad: number
}

const names = ['이름 없는 모험가', '들어 본 이름', '거리에 도는 이름', '옆 마을까지 간 이름', '노래가 된 이름']

export const fameName = ({ level }: Fame) => names[level - 1]

/** 캐릭터에 적어 두는 모양. filled는 인지도가 생기기 전에 본 엔딩으로 한 번 채운 양 */
export type Renown = Fame & { filled: { good: number; bad: number } }

/** 이번 판에서 오른 양. up은 레벨이 올랐는지 */
export type FameGain = Renown & { gain: { good: number; bad: number }; up: boolean }

/** 아직 서버에서 받지 못했으면 null */
export const fameOf = (character: Character): Fame | null => character.renown ?? null
