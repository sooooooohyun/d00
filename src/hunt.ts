// 사냥대회에서만 쓰는 값. 서버의 huntView가 만든다.
import type { Move, PlayState } from './play.ts'

/** 고를 발자국. 사냥감의 이름과 무게는 고르기 전에 오지 않는다. angry면 싸워야 하는 상대다. */
export type Track = { id: string; text: string; angry?: boolean }

export type Hunt = {
  /** 해가 지기까지 남은 칸 */
  sun: { left: number; max: number }
  /** 내가 잡은 제일 큰 한 마리의 무게(근). 아직 없으면 0 */
  best: number
  /** 겨루는 사람들의 제일 큰 무게. out이면 실격 */
  rivals: { name: string; best: number; out?: boolean }[]
  /** 지금 골라야 하는 발자국. 고를 것이 없으면 빈 배열 */
  tracks?: Track[]
  /** 고비가 있는 싸움이면 지금 고비의 이름 */
  phase?: string | null
}

export const huntOf = (state: PlayState | null) => state?.hunt ?? null

export const followTrack = (targetId: string): Move => ({ type: '발자국', targetId })

export type Rank = { name: string; best: number; mine: boolean; out: boolean; place: number }

/** 무거운 차례. 무게가 같으면 같은 등수이고, 실격한 사람은 등수 없이 맨 뒤에 둔다. */
export function ranksOf({ best, rivals }: Hunt): Rank[] {
  const all = [
    { name: '나', best, mine: true, out: false },
    ...rivals.map((rival) => ({ name: rival.name, best: rival.best, mine: false, out: rival.out ?? false })),
  ]
  const running = all.filter(({ out }) => !out)
  return all
    .map((one) => ({ ...one, place: running.filter((other) => other.best > one.best).length + 1 }))
    .sort((a, b) => Number(a.out) - Number(b.out) || a.place - b.place)
}
