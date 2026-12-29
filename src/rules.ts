// 룰북의 "캐릭터 만들기"와 "무기"를 옮긴 표와 계산. 고르는 동안 보여 주는 용도이고, 서버가 다시 계산한다.
// 수치는 backend/rules-data.js와 같아야 한다. tests/rules.test.mjs가 비교한다.

// ── 종족과 능력치 ──
export const stats = [
  { name: '힘', use: '주먹, 장검, 대검의 피해' },
  { name: '건강', use: '체력. 독과 추위를 견딘다' },
  { name: '체격', use: '체력, 몸집. 밀치고 버틴다' },
  { name: '민첩', use: '회피, 전투 순서, 단검과 활의 피해' },
  { name: '지능', use: '마법의 피해. 아는 것을 떠올린다' },
  { name: '정신', use: '이성치와 의지' },
  { name: '매력', use: '첫인상, 낯선 사람의 호감' },
] as const

export type StatName = (typeof stats)[number]['name']
export type Stats = Record<StatName, number>

/** 값은 stats와 같은 순서로 적는다. */
function statsOf(...values: number[]): Stats {
  return Object.fromEntries(stats.map((stat, i) => [stat.name, values[i]])) as Stats
}

export const noStats = statsOf(0, 0, 0, 0, 0, 0, 0)

export type Race = { name: string; about: string; trait: string; base: Stats }

export const races: Race[] = [
  {
    name: '인간',
    about: '가장 짧게 살고 가장 많이 남긴다. 못하는 것이 없고, 그래서 무엇이든 되려고 한다.',
    trait: '왕국에서 하는 첫 화술 판정이 유리하다.',
    base: statsOf(50, 50, 50, 50, 50, 50, 50),
  },
  {
    name: '엘프',
    about: '숲에서 태어나 나무보다 오래 산다. 가볍고 빠르고 아름답지만, 한 번 제대로 맞으면 크게 휘청인다.',
    trait: '숲과 산에서 하는 첫 길찾기 판정이 유리하다.',
    base: statsOf(40, 50, 40, 60, 50, 50, 60),
  },
  {
    name: '마족',
    about: '던전 깊은 곳에서 올라온 이들의 후손이다. 뿔과 날개가 있고 마력이 짙다.',
    trait: '비행을 쓸 수 있다. 대신 왕국에서 하는 첫 화술 판정이 불리하다(협박과 변장했을 때는 괜찮다).',
    base: statsOf(50, 50, 60, 40, 60, 50, 40),
  },
]

export function addPoints<Name extends string>(base: Record<Name, number>, added: Record<Name, number>) {
  const sum = { ...base }
  for (const name in added) sum[name] += added[name]
  return sum
}

/** 능력치와 기능에 각각 나눠 넣는 점수와, 한 칸에 넣을 수 있는 점수 */
export const TOTAL_POINTS = 20
export const MAX_ADDED = 20
/** 처음 나눠 넣을 때의 상한. 경험치로는 90까지 올린다. */
export const MAX_START = 60

/** 아직 나눠 넣지 않은 점수 */
export function leftOf(added: Record<string, number>) {
  return TOTAL_POINTS - Object.values(added).reduce((sum, value) => sum + value, 0)
}

export const hpOf = (values: Stats, jobHp: number) => Math.floor((values.건강 + values.체격) / 5) + jobHp
export const mindOf = (values: Stats, jobMind: number) => values.정신 + jobMind

/** 추천 배분: 공격에 쓰는 능력치, 민첩, 건강, 정신, 체격 순서로 60까지 채운다. */
export function recommendStats(race: Race, { attackStat: attack }: Job): Stats {
  const added = { ...noStats }
  for (const name of [attack, '민첩', '건강', '정신', '체격'] as const) {
    added[name] = Math.max(0, Math.min(MAX_START - race.base[name], leftOf(added)))
  }
  return added
}

// ── 기능과 직업 ──

export const skills = [
  { name: '주먹', group: '공격(물리)', use: '때리고, 메치고, 붙잡는다. 빈손으로도 싸운다' },
  { name: '무기', group: '공격(물리)', use: '칼, 단검, 활을 쓴다' },
  { name: '화염', group: '공격(마법)', use: '불을 켜고, 태우고, 얼음을 녹인다' },
  { name: '물', group: '공격(마법)', use: '불을 끄고, 씻어 내고, 얼려서 길을 만든다' },
  { name: '전기', group: '공격(마법)', use: '장치를 깨우고, 잠든 것을 깨운다' },
  { name: '빛', group: '공격(마법)', use: '어둠을 밝히고, 저주를 풀고, 영혼을 달랜다' },
  { name: '바람', group: '공격(마법)', use: '소리를 보내고, 냄새와 안개를 걷는다' },
  { name: '협박', group: '화술', use: '겁을 줘서 물러나거나 입을 열게 한다' },
  { name: '말재주', group: '화술', use: '설득하고, 흥정하고, 거짓말한다' },
  { name: '매혹', group: '화술', use: '호감을 사고, 노래하고, 마음을 흔든다' },
  { name: '은밀행동', group: '은신', use: '숨고, 발소리를 죽이고, 뒤를 밟는다' },
  { name: '변장', group: '은신', use: '다른 사람인 척하고, 목소리를 바꾼다' },
  { name: '길찾기', group: '기술', use: '길을 찾고, 발자국을 쫓고, 날씨를 읽는다' },
  { name: '열쇠따기', group: '기술', use: '자물쇠, 함정, 장치, 남의 주머니를 다룬다' },
  { name: '관찰', group: '기술', use: '숨긴 것을 찾고, 글을 읽고, 거짓을 눈치챈다' },
  { name: '운동', group: '몸놀림', use: '오르고, 뛰고, 헤엄친다' },
  { name: '회피', group: '몸놀림', use: '공격, 떨어지는 돌, 함정을 피한다' },
  { name: '비행', group: '몸놀림', use: '마족이거나 바람이 50 이상이거나 탈것이 있을 때만 쓴다' },
  { name: '의지', group: '마음', use: '공포를 견디고, 유혹을 뿌리친다' },
] as const

export type SkillName = (typeof skills)[number]['name']
export type Points = Record<SkillName, number>

export const noPoints = Object.fromEntries(skills.map(({ name }) => [name, 0])) as Points

/** 마법사가 잘하는 순서대로 바꿀 수 있는 속성 */
export const elements = ['화염', '전기', '물'] as const
export type Element = (typeof elements)[number]

export type Job = {
  name: string
  /** 가장 잘하는 것부터 50, 40, 40, 30, 30 */
  best: readonly SkillName[]
  /** 주먹의 시작 값. 시작 상한이라 만들 때 더 올리지 못한다. */
  fist?: number
  /** 체력과 이성치에 더하는 값 */
  hp: number
  mind: number
  /** 추천 배분에서 먼저 올리는 능력치 */
  attackStat: StatName
  about: string
  ability: string
  effect: string
}

export const jobs: Job[] = [
  {
    name: '전사', best: ['무기', '주먹', '운동', '협박', '길찾기'], fist: 60, hp: 4, mind: 0, attackStat: '힘',
    about: '맨 앞에 서는 사람. 겁이 없는 게 아니라 티를 안 낸다',
    ability: '강타', effect: '명중하면 피해 +1d6',
  },
  {
    name: '도적', best: ['무기', '은밀행동', '열쇠따기', '변장', '관찰'], fist: 60, hp: 2, mind: 5, attackStat: '힘',
    about: '문이 잠겨 있다는 말을 초대로 듣는 사람',
    ability: '급소 노리기', effect: '유리함을 얻고, 명중하면 피해 +1d6',
  },
  {
    name: '마법사', best: ['화염', '전기', '관찰', '물', '길찾기'], hp: 0, mind: 10, attackStat: '지능',
    about: '책을 너무 많이 읽어서 밖으로 쫓겨난 사람',
    ability: '마력 폭발', effect: '피해 +1d6+2. 빗나가도 이 피해는 준다',
  },
  {
    name: '성직자', best: ['빛', '말재주', '관찰', '물', '매혹'], hp: 0, mind: 10, attackStat: '지능',
    about: '신이 대답하지 않아도 기도하는 사람',
    ability: '치유의 빛', effect: '나나 동료의 체력을 1d6+1 회복하고, 공격도 한다',
  },
  {
    name: '사냥꾼', best: ['무기', '길찾기', '관찰', '은밀행동', '운동'], fist: 60, hp: 2, mind: 5, attackStat: '힘',
    about: '사흘을 기다렸다가 한 발만 쏘는 사람',
    ability: '조준', effect: '유리함을 얻고, 명중하면 피해 +1d4',
  },
  {
    name: '음유시인', best: ['바람', '매혹', '말재주', '변장', '은밀행동'], hp: 0, mind: 10, attackStat: '지능',
    about: '죽을 뻔한 이야기를 가장 재미있게 하는 사람',
    ability: '매혹의 선율', effect: '이번 라운드 적의 공격 한 번을 막고, 공격도 한다',
  },
]

export const BEST_VALUES = [50, 40, 40, 30, 30]
const OTHER_VALUE = 20

/** 직업이 잘하는 기능. 마법사는 고른 속성 순서로 50, 40, 30을 바꿔 넣는다. */
export function bestOf(job: Job, order: readonly Element[]): SkillName[] {
  if (job.name !== '마법사') return [...job.best]
  const [first, second, third] = order
  return [first, second, '관찰', third, '길찾기']
}

/** 점수를 넣기 전의 기능치. 회피와 의지는 능력치의 절반이다. */
export function baseSkills(job: Job, order: readonly Element[], stats: Record<StatName, number>, more = 0, old = false): Points {
  const best = bestOf(job, order)
  const values = Object.fromEntries(
    skills.map(({ name }) => [name, best.includes(name) ? BEST_VALUES[best.indexOf(name)] + more : OTHER_VALUE]),
  ) as Points
  if (job.fist && !old) values.주먹 = job.fist
  return { ...values, 회피: Math.floor(stats.민첩 / 2), 의지: Math.floor(stats.정신 / 2) }
}

/** 추천 배분: 직업이 가장 잘하는 기능(몸으로 싸우는 직업은 무기)과 회피에 10점씩. 주먹은 이미 상한이다. */
export function recommendSkills(job: Job, order: readonly Element[]): Points {
  return { ...noPoints, [bestOf(job, order)[0]]: 10, 회피: 10 }
}

// ── 무기 ── 모험을 떠나기 전에 하나 고르고, 도중에는 바꿀 수 없다.

/** 무기는 재력으로 산다. false면 모든 무기로 시작할 수 있다. */
export const SHOP_OPEN: boolean = true

export type Weapon = {
  /** 분류: 단검, 장검, 지팡이… 특징은 분류를 따르고, 같은 분류에 이름과 등급이 다른 무기가 여럿 있을 수 있다. */
  kind: string
  name: string
  /** 살 때 깎는 재력 */
  price: number
  /** 이 기능으로 공격할 때만 피해를 더한다. */
  skills: SkillName[]
  damage: number
  trait: string
  /** 들 수 있는 가장 낮은 힘 */
  minPower?: number
}

/** 특징은 분류로 정해진다. 등급이 달라도 같다. */
const traits = {
  단검: '숨기기 쉽다. 전투의 첫 공격이 유리하다',
  장검: '까다로운 점이 없다',
  대검: '힘이 60 이상이어야 든다. 회피할 때 기능치를 20 낮춰 굴린다',
  활: '첫 라운드에는 적의 공격을 받지 않는다',
  지팡이: '내성이 있는 적에게도 불리하지 않다',
  성물: '해골, 유령, 악마에게 하는 협박을 빛으로 굴릴 수 있다',
  악기: '전투마다 한 번, 실패한 회피를 다시 굴린다',
}

/** 분류마다 가장 낮은 등급을 먼저 적는다. */
export const weapons: Weapon[] = [
  { kind: '맨주먹', name: '맨주먹', price: 0, skills: ['주먹'], damage: 0, trait: '빼앗기지 않는다. 주먹으로 싸운다. 어려운 성공 이상이면 이번 라운드 적의 첫 공격이 불리해진다' },
  { kind: '단검', name: '낡은 단검', price: 2, skills: ['무기'], damage: 1, trait: traits.단검 },
  { kind: '단검', name: '잘 벼린 단검', price: 6, skills: ['무기'], damage: 2, trait: traits.단검 },
  { kind: '단검', name: '그림자 단검', price: 12, skills: ['무기'], damage: 3, trait: traits.단검 },
  { kind: '장검', name: '녹슨 장검', price: 3, skills: ['무기'], damage: 2, trait: traits.장검 },
  { kind: '장검', name: '기사의 장검', price: 8, skills: ['무기'], damage: 3, trait: traits.장검 },
  { kind: '장검', name: '왕실 장검', price: 15, skills: ['무기'], damage: 4, trait: traits.장검 },
  { kind: '대검', name: '이 빠진 대검', price: 3, skills: ['무기'], damage: 3, trait: traits.대검, minPower: 60 },
  { kind: '대검', name: '강철 대검', price: 8, skills: ['무기'], damage: 4, trait: traits.대검, minPower: 60 },
  { kind: '대검', name: '용 사냥꾼의 대검', price: 15, skills: ['무기'], damage: 5, trait: traits.대검, minPower: 60 },
  { kind: '활', name: '낡은 활', price: 3, skills: ['무기'], damage: 1, trait: traits.활 },
  { kind: '활', name: '사냥꾼의 활', price: 8, skills: ['무기'], damage: 2, trait: traits.활 },
  { kind: '활', name: '바람의 활', price: 15, skills: ['무기'], damage: 3, trait: traits.활 },
  { kind: '지팡이', name: '금 간 지팡이', price: 3, skills: ['화염', '물', '전기'], damage: 2, trait: traits.지팡이 },
  { kind: '지팡이', name: '수정 지팡이', price: 8, skills: ['화염', '물', '전기'], damage: 3, trait: traits.지팡이 },
  { kind: '지팡이', name: '현자의 지팡이', price: 15, skills: ['화염', '물', '전기'], damage: 4, trait: traits.지팡이 },
  { kind: '성물', name: '빛바랜 성물', price: 3, skills: ['빛'], damage: 1, trait: traits.성물 },
  { kind: '성물', name: '은빛 성물', price: 8, skills: ['빛'], damage: 2, trait: traits.성물 },
  { kind: '성물', name: '성자의 성물', price: 15, skills: ['빛'], damage: 3, trait: traits.성물 },
  { kind: '악기', name: '줄 풀린 악기', price: 2, skills: ['바람'], damage: 1, trait: traits.악기 },
  { kind: '악기', name: '장인의 악기', price: 6, skills: ['바람'], damage: 2, trait: traits.악기 },
  { kind: '악기', name: '별노래 악기', price: 12, skills: ['바람'], damage: 3, trait: traits.악기 },
]

const forJob: Record<string, string> = {
  전사: '대검', 도적: '단검', 마법사: '지팡이', 성직자: '성물', 사냥꾼: '활', 음유시인: '악기',
}

export function canHold(weapon: Weapon, { stats }: Built) {
  return stats.힘 >= (weapon.minPower ?? 0)
}

/** 등급이 없던 때의 무기 이름은 그 분류의 가장 낮은 등급으로 본다. */
export function weaponNamed(name: string) {
  return (weapons.find((one) => one.name === name) ?? weapons.find((one) => one.kind === name))?.name ?? name
}

/** 파는 무기를 분류별로 묶은 것. 상점에 쓴다. */
export const weaponKinds = [...new Set(weapons.filter(({ price }) => price > 0).map(({ kind }) => kind))]
  .map((kind) => ({ kind, items: weapons.filter((one) => one.kind === kind) }))

/** 시작하기 전에 고를 수 있는 무기: 맨주먹과 산 무기 */
export function ownedWeapons({ weapons: bought }: { weapons: string[] }): Weapon[] {
  return weapons.filter(({ name, price }) => price === 0 || bought.includes(name))
}

/** 집중이나 직업 능력을 한 번 쓸 때 드는 이성치와 남겨야 하는 이성치. 서버의 RULES.tire, RULES.keepMind와 같다. */
export const MIND_COST = 5
export const KEEP_MIND = 10

/** 재력의 상한. 서버의 RULES.maxWealth와 같다. */
export const MAX_WEALTH = 99

/** 재력에 따라 시나리오를 시작할 때 갖는 골드 */
export function startGold(wealth: number) {
  return 5 + wealth * 2
}

/** 직업에 어울리는 무기. 힘이 모자라면 장검이다. */
export function recommendWeapon(job: string, character: Built): Weapon {
  const weapon = weapons.find(({ kind }) => kind === forJob[job]) ?? weapons[0]
  return canHold(weapon, character) ? weapon : weapons.find(({ kind }) => kind === '장검')!
}

export const attackSkills: SkillName[] = ['주먹', '무기', '화염', '물', '전기', '빛', '바람']

/** 이 무기로 공격할 때 가장 높은 기능 */
export function weaponSkill(name: string, { skills }: Built): SkillName {
  const weapon = weapons.find((item) => item.name === name) ?? weapons[0]
  return weapon.skills.reduce((best, skill) => (skills[skill] > skills[best] ? skill : best))
}

// ── 합계 ──

/** 저장하는 것도, 서버에 보내는 것도 합계가 아니라 이 점수들이다. */
export type Build = {
  race: string
  job: string
  elements: Element[]
  addedStats: Stats
  addedSkills: Points
  /** 경험치로 올린 값과 대성공으로 오른 값 */
  raised: Points
  bonus: Points
  hpUps: number
  mindUps: number
  /** 0이면 지금 규칙으로 만든 캐릭터, 1 이상이면 예전 캐릭터에게 올려 준 주먹의 기본값. 없으면 아직 올려 주지 않은 것 */
  fist?: number
}
export type Built = { stats: Stats; skills: Points; hp: number; mind: number }

/** 60점씩 나누던 때에 만든 캐릭터인지. 다시 배분하기 전까지는 그때의 값(직업 기능 +10)을 그대로 쓴다. */
export const isOldBuild = ({ addedStats }: Pick<Build, 'addedStats'>) => leftOf(addedStats) < 0

/** 저장한 점수에서 지금 값을 계산한다. */
export function totalsOf(build: Build): Built {
  const race = races.find((item) => item.name === build.race)!
  const job = jobs.find((item) => item.name === build.job)!
  const values = addPoints(race.base, build.addedStats)
  const old = build.fist !== 0 && Boolean(job.fist)
  const base = baseSkills(job, build.elements, values, isOldBuild(build) ? 10 : 0, old)
  if (old && build.fist) base.주먹 = build.fist
  const total = [build.addedSkills, build.raised, build.bonus].reduce(addPoints, base)
  if (old && !build.fist) total.주먹 = Math.max(job.fist!, total.주먹, total.무기)
  for (const { name } of skills) total[name] = Math.min(90, total[name])
  return { stats: values, skills: total, hp: hpOf(values, job.hp) + build.hpUps * 2, mind: mindOf(values, job.mind) + build.mindUps * 5 }
}

/** 맨주먹을 무기 기능으로도 굴리던 때의 캐릭터에게 주먹을 한 번 올려 준다: 60, 지금 주먹, 지금 무기 가운데 가장 높은 값 */
export function keptFist(build: Build): number {
  if (build.fist !== undefined || !jobs.find((item) => item.name === build.job)?.fist) return build.fist ?? 0
  return totalsOf(build).skills.주먹 - build.addedSkills.주먹 - build.raised.주먹 - build.bonus.주먹
}

/** 평판에 따른 소문 이름. 룰북의 “평판” */
export function rumorOf(reputation: number) {
  if (reputation >= 50) return '이름난 사람'
  if (reputation >= 20) return '좋은 소문'
  if (reputation > -20) return '떠도는 소문 없음'
  if (reputation > -50) return '나쁜 소문'
  return '악명'
}
