// 룰북의 "성장과 사망"을 옮긴 것. 비용은 화면에 보여 주는 용도이고, 저장할 때는 서버가 다시 계산한다.
import type { Character } from './characters.ts'
import type { Renown } from './fame.ts'
import type { Strike } from './forge.ts'
import type { Over, QuitCost } from './play.ts'
import { canHold, noPoints, MAX_WEALTH, totalsOf, weaponKinds, weapons, type Points, type SkillName, type Stats } from './rules.ts'

export const MAX_SKILL = 90
export const VITAL_COST = 20
/** 체력 +2와 이성치 +5를 합쳐 여섯 번까지 */
export const MAX_VITAL_UPS = 6

const titles = [
  { name: '영웅', from: 250 },
  { name: '베테랑', from: 100 },
  { name: '모험가', from: 30 },
]

/** 칭호는 지금까지 받은 경험치 합계로 정한다. */
export function titleOf({ expTotal }: Character) {
  return titles.find((title) => expTotal >= title.from)?.name ?? '새내기'
}

/** 기능치를 1 올리는 비용 */
export function skillCost(value: number) {
  if (value < 60) return 2
  if (value < 80) return 5
  return 10
}

function spend(character: Character, cost: number): Character {
  return { ...character, exp: character.exp - cost, expSpent: character.expSpent + cost }
}

export function raiseSkill(character: Character, skill: SkillName): Character {
  const value = totalsOf(character).skills[skill]
  const cost = skillCost(value)
  if (value >= MAX_SKILL || character.exp < cost) return character
  return { ...spend(character, cost), raised: { ...character.raised, [skill]: character.raised[skill] + 1 } }
}

export function raiseVital(character: Character, vital: 'hp' | 'mind'): Character {
  if (character.hpUps + character.mindUps >= MAX_VITAL_UPS || character.exp < VITAL_COST) return character
  const key = vital === 'hp' ? 'hpUps' : 'mindUps'
  return { ...spend(character, VITAL_COST), [key]: character[key] + 1 }
}

/** 지금 이 무기를 살 수 없는 까닭. 살 수 있으면 null */
export function cannotBuy(character: Character, name: string): string | null {
  const weapon = weapons.find((one) => one.name === name)
  if (!weapon || weapon.price === 0) return '파는 무기가 아니에요.'
  const { kind, items } = weaponKinds.find((one) => one.kind === weapon.kind)!
  if (character.forge?.[kind] || character.weapons.includes(name)) return '이미 갖고 있어요.'
  if (!character.forge && character.weapons.length) return '이 브라우저에 저장할 자리가 없어서 지금은 살 수 없어요.'
  if (items[0].name !== name) return '강화해서 만드는 무기예요.'
  if (character.play) return '모험 중에는 살 수 없어요.'
  if (!canHold(weapon, totalsOf(character))) return `힘이 ${weapon.minPower} 이상이어야 들 수 있어요.`
  if (character.wealth < weapon.price) return `재력이 ${weapon.price - character.wealth} 모자라요.`
  return null
}

/** 재력을 깎아서 산다. 되팔 수 없다. */
export function buyWeapon(character: Character, name: string): Character {
  if (cannotBuy(character, name)) return character
  const { price, kind } = weapons.find((one) => one.name === name)!
  // 새 무기는 다음 모험이 끝난 뒤부터 강화할 수 있다.
  return { ...character, wealth: character.wealth - price, weapons: [...character.weapons, name], forge: { ...character.forge, [kind]: { step: 0, ready: false } } }
}

/** 두드린 결과를 적는다. 무기의 이름도 단계에 맞게 바뀐다. */
export function applyStrike(character: Character, { kind, step, ready, wealth, name }: Strike): Character {
  const kindOf = (one: string) => weapons.find((weapon) => weapon.name === one)?.kind
  return { ...character, wealth, weapons: character.weapons.map((one) => (kindOf(one) === kind ? name : one)), forge: { ...character.forge, [kind]: { step, ready } } }
}

/** 두 60점을 새로 나누고 쓴 경험치를 모두 돌려받는다. 종족, 직업, 대성공 보너스는 남는다. */
export function reallocate(character: Character, addedStats: Stats, addedSkills: Points): Character {
  return {
    ...character, addedStats, addedSkills,
    raised: noPoints, hpUps: 0, mindUps: 0, fist: 0, made: character.made && [],
    exp: character.exp + character.expSpent, expSpent: 0,
  }
}

const renownOf = ({ level, exp, next, good, bad, filled }: Renown): Renown => ({ level, exp, next, good, bad, filled })

/** 서버가 끝낸 판을 캐릭터에 적고 잠금을 푼다. 받는 경험치와 잃는 양은 서버가 정한 값이다. */
export function finishAdventure(character: Character, over: Over): Character {
  const values = totalsOf(character).skills
  const bonus = { ...character.bonus }
  // 이미 90인 기능은 오르지 않는다.
  for (const name of new Set<SkillName>(over.grown)) if (values[name] < MAX_SKILL) bonus[name] += 1
  const scenarioId = character.play!.scenarioId
  const seen = character.endings[scenarioId] ?? []
  return {
    ...character,
    bonus,
    exp: character.exp - over.loss + over.exp,
    expTotal: character.expTotal + over.exp,
    // 판을 하는 동안 돌려받은 재력이 있을 수 있어서 바뀐 만큼만 더한다.
    wealth: over.wealth ? Math.max(0, Math.min(MAX_WEALTH, character.wealth + over.wealth.after - over.wealth.before)) : character.wealth,
    reputation: over.reputation?.after ?? character.reputation,
    rewards: [...new Set([...character.rewards, ...(over.wealth?.rewards ?? [over.wealth?.reward ?? []].flat()), ...(over.reputation?.rewards ?? [])])],
    tried: [...new Set([...(character.tried ?? []), ...(over.tried ?? [])])],
    bondBox: over.bonds?.box ?? character.bondBox,
    bonds: over.bonds?.list ?? character.bonds,
    renown: over.renown ? renownOf(over.renown) : character.renown,
    // 배드 엔딩이 아니면 가진 무기를 모두 한 번씩 다시 두드려 볼 수 있다. 안 쓴 기회는 쌓이지 않는다.
    forge: over.forge && character.forge ? Object.fromEntries(Object.entries(character.forge).map(([kind, one]) => [kind, { ...one, ready: true }])) : character.forge,
    skillMaking: character.skillMaking || over.skillMaking,
    names: [...new Set([...(character.names ?? []), ...(over.names ?? [])])],
    endings: {
      ...character.endings,
      [scenarioId]: seen.some(({ id }) => id === over.ending.id) ? seen : [...seen, over.ending],
    },
    play: null,
  }
}

/** 포기하면 아무것도 받지 않지만, 모아 둔 경험치는 깎지 않는다. 엔딩을 본 것으로 치지 않는다. cost는 play.ts의 quitPlay가 알려 준다. */
export function giveUp(character: Character, cost: QuitCost | number = 0): Character {
  const { loss: wealthLoss, fame, renown } = typeof cost === 'number' ? { loss: cost, fame: 0 } : cost
  // 그만두면 호감도는 더하지 않고, 인지도는 나쁜 쪽만 남는다.
  return { ...character, renown: renown ? renownOf(renown) : character.renown, reputation: Math.max(-100, character.reputation + fame), wealth: Math.max(0, character.wealth - wealthLoss), play: null }
}
