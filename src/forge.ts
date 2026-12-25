// 룰북의 “무기 강화”. 화면에 보여 주는 용도이고, 굴리고 재력을 깎는 것은 서버가 한다.
import type { Character } from './characters.ts'
import { MAX_WEALTH, weaponKinds, weapons, type Weapon } from './rules.ts'

/** 대장간. 열면 가게에서는 낡은 무기만 판다. */
export const FORGE_OPEN: boolean = true

/** n번째 줄은 +n에서 +(n+1)로 올릴 때. fail은 실패하면 드는 재력 */
export const forgeSteps = [
  { chance: 90, cost: 2, fail: 1, gain: '전투마다 한 번, 피해 주사위를 두 번 굴려 높은 쪽을 써요' },
  { chance: 70, cost: 3, fail: 1, gain: '더 좋은 무기가 돼요. 피해 +1' },
  { chance: 50, cost: 4, fail: 1, gain: '피해 주사위 두 번 굴리기를 전투마다 두 번 써요' },
  { chance: 35, cost: 5, fail: 1, gain: '이름난 무기가 돼요. 피해 +1' },
  { chance: 20, cost: 6, fail: 1, gain: '피해 +1' },
]

/** 강화한 무기의 이름과 피해. +2와 +4에서 다음 등급이 된다. */
export function forged(kind: Weapon['kind'], step: number): Pick<Weapon, 'name' | 'damage'> {
  const { items } = weaponKinds.find((one) => one.kind === kind)!
  const { name, damage } = items[Math.min(Math.floor(step / 2), items.length - 1)]
  return { name, damage: damage + (step >= forgeSteps.length ? 1 : 0) }
}

/** 가진 무기의 강화 단계. ready는 이번에 두드려 볼 수 있는지(엔딩을 볼 때마다 무기마다 한 번) */
export type Forging = { kind: string; step: number; ready: boolean }

/** 캐릭터에 적어 두는 강화 단계. { 분류: 단계와 기회 } */
export type ForgeBook = Record<string, { step: number; ready: boolean }>

export function forgingsOf({ forge = {} }: Pick<Character, 'forge'>): Forging[] {
  return Object.entries(forge).map(([kind, one]) => ({ kind, ...one }))
}

/** 두드린 결과. spent는 든 재력, wealth는 남은 재력, line은 대장장이의 말 */
export type Strike = Forging & { roll: number; chance: number; success: boolean; spent: number; wealth: number; name: string; damage: number; twice: number; line: string }

export type Struck = Pick<Strike, 'roll' | 'success'>

/**
 * 강화가 없던 때의 캐릭터를 옮긴다. 산 쓸 만한 무기는 +2, 이름난 무기는 +4가 되고, 같은 분류는 가장 높은 것 하나만 남는다.
 * 빠진 무기에 쓴 재력은 돌려준다. 옮기기 전의 것은 characters.ts가 따로 남겨 둔다.
 */
export function openForge<T extends Pick<Character, 'weapons' | 'forge' | 'endings' | 'play' | 'wealth' | 'refunded'>>(character: T): T {
  if (character.forge) return character
  const ready = Object.values(character.endings ?? {}).some((seen) => seen.some(({ kind }) => kind !== '배드'))
  const forge: ForgeBook = {}
  const best: string[] = []
  for (const { kind, items } of weaponKinds) {
    const grade = items.findLastIndex(({ name }) => character.weapons.includes(name))
    if (grade < 0) continue
    forge[kind] = { step: grade * 2, ready }
    best.push(items[grade].name)
  }
  const { play } = character
  const kindOf = (name: string) => weapons.find((one) => one.name === name)?.kind
  const held = play && !best.includes(play.weapon) && best.find((name) => kindOf(name) === kindOf(play.weapon))
  return { ...refund(character, character.weapons), forge, weapons: best, play: play && held ? { ...play, weapon: held } : play }
}

/** 빠진 무기에 쓴 재력을 한 번만 돌려준다. bought: 옮기기 전에 갖고 있던 무기 */
export function refund<T extends Pick<Character, 'wealth' | 'refunded'>>(character: T, bought: string[]): T {
  if (character.refunded !== undefined) return character
  const refunded = weaponKinds.reduce((sum, { items }) => {
    const owned = items.filter(({ name }) => bought.includes(name))
    return sum + owned.slice(0, -1).reduce((all, { price }) => all + price, 0)
  }, 0)
  return { ...character, refunded, wealth: Math.min(MAX_WEALTH, character.wealth + refunded) }
}
