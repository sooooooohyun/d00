// 혼자서 캐릭터 여럿을 번갈아 조종하는 파티. 내 컴퓨터의 개발 서버에서만 쓴다.
import type { Character, Roster } from './characters.ts'
import { loadAccount } from './account.ts'
import { practiceMates, type Party } from './play.ts'

/** PC의 개발 서버와, 서버가 관리자라고 한 계정에서만 보인다. 서버가 다시 확인한다. */
export const canPractice = () => import.meta.env.DEV || Boolean(loadAccount()?.admin)

/** 함께 간 캐릭터와 저마다 든 무기. 적힌 순서가 파티 순서다. */
export type Cast = { characterId: string; weapon: string }[]

const KEY = 'practice-party'

/** 하던 판의 파티. 판 번호를 잃어도 같은 사람으로 다시 시작할 수 있게 적어 둔다. */
export function loadCast(): Cast {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Cast
  } catch {
    return []
  }
}

/** 빈 목록을 넘기면 지운다. */
export function saveCast(cast: Cast) {
  try {
    if (cast.length) localStorage.setItem(KEY, JSON.stringify(cast))
    else localStorage.removeItem(KEY)
  } catch {
    // 저장하지 못하면 하던 판을 이어 할 수 없다.
  }
}

/** 파티의 캐릭터를 순서대로 찾는다. 연습용 동료는 저장된 캐릭터에 없다. */
export function castOf(cast: Cast, roster: Roster): { character: Character; weapon: string }[] {
  const everyone = [...roster.characters, ...practiceMates()]
  return cast.flatMap(({ characterId, weapon }) => {
    const character = everyone.find(({ id }) => id === characterId)
    return character ? [{ character, weapon }] : []
  })
}

/** 지금 조종하는 캐릭터가 쓰러졌거나 이번에 이미 움직였는지. 말만 할 수 있다. */
export function isResting({ now, mine, wait, lap, members }: Party): boolean {
  const me = members.find(({ id }) => id === (mine ?? now))
  return Boolean(me && (me.down || (lap && me.acted) || wait))
}
