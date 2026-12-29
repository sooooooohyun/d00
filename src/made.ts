// 서버의 skill-making.js가 주는 값. 열리지 않은 캐릭터의 화면에는 아무것도 보이지 않게, 이름과 설명은 여기에 적지 않고 서버에서만 받는다.
import { callApi } from './api.ts'
import type { Character } from './characters.ts'
import { sentOf } from './play.ts'
import type { SkillName, StatName } from './rules.ts'

/** 캐릭터에 적어 두는 것 */
export type Made = { kind: string; name: string }

/** base는 처음 이름, effect는 성공했을 때 일어나는 일, rule은 성공하는 조건, hard는 어려운 스킬, mind는 드는 이성치 */
export type MadeView = Made & { base: string; main: SkillName | StatName; sub: SkillName | StatName; effect: string; rule: string; hard?: true; mind: number }

/** chapter는 룰북 맨 아래에 붙는 글(rulebook.md와 같은 모양). kinds의 why는 지금 만들 수 없는 까닭이고, 만들 수 있으면 null */
export type MadeBook = {
  chapter: string
  cost: number
  max: number
  min: number
  nameMax: number
  made: MadeView[]
  kinds: (MadeView & { values: { main: number; sub: number }; why: string | null })[]
}

const asked = (character: Character) => ({ ...sentOf('', character), play: character.play ? {} : undefined })

/** 열리지 않은 캐릭터면 null */
export function getMadeBook(character: Character) {
  return callApi<MadeBook | null>('getSkillBook', { character: asked(character) })
}

/** name이 빈칸이면 처음 이름을 쓴다. 받은 것은 addMade로 캐릭터에 적는다. */
export function makeOne(character: Character, kind: string, name = '') {
  return callApi<{ skill: MadeView; cost: number; exp: number }>('makeSkill', { kind, name, character: asked(character) })
}

/** 만든 것을 캐릭터에 적고 경험치를 깎는다. */
export function addMade(character: Character, { skill, cost }: { skill: MadeView; cost: number }): Character {
  return { ...character, exp: character.exp - cost, expSpent: character.expSpent + cost, made: [...(character.made ?? []), { kind: skill.kind, name: skill.name }] }
}
