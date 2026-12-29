// 캐릭터는 이 브라우저에 저장하고, 로그인했으면 계정에도 저장한다. (account.ts의 pushRoster)
import { pushRoster } from './account.ts'
import type { Made } from './made.ts'
import type { Bond } from './bonds.ts'
import type { Renown } from './fame.ts'
import { openForge, refund, type ForgeBook } from './forge.ts'
import { keptFist, noPoints, weaponNamed, type Build } from './rules.ts'

export type Mode = 'solo' | 'party'

/** 진행 중인 판. playId는 서버가 정한 번호이고, 아직은 혼자 할 때만 있다. */
export type Play = { mode: Mode; scenarioId: string; title: string; weapon: string; playId?: string }

export type EndingKind = '해결' | '중간' | '배드' | '실패'
export type SeenEnding = { id: string; name: string; kind: EndingKind; best?: boolean }

/** 능력치, 기능, 체력, 이성치의 합계는 rules.ts의 totalsOf(character)로 구한다. */
export type Character = Build & {
  id: string
  name: string
  /** 생김새 */
  looks: string
  /** 남은 경험치, 받은 합계, 쓴 경험치 */
  exp: number
  expTotal: number
  expSpent: number
  /** 재력 0~99. 진엔딩이나 재력이 오른다고 적힌 결과로만 오른다. */
  wealth: number
  /** 평판 -100~100. 판이 끝날 때 바뀐다. 이름은 rules.ts의 rumorOf */
  reputation: number
  /** 재력을 깎아서 산 무기. 계속 갖는다. */
  weapons: string[]
  /** 재력과 평판을 이미 올려 준 결과. 같은 결과로는 한 번만 오른다. */
  rewards: string[]
  /** 써 본 룰의 이름. 처음 쓰는 룰만 GM이 권한다. */
  tried: string[]
  /** 이름을 알게 된 인물. 다음 판에도 이름으로 보인다. */
  names?: string[]
  /** 서버가 적어 준 호감도. 화면은 뜻을 풀지 않고 그대로 갖고 있다가 다음 판에 보낸다. */
  bondBox?: string
  /** 이름을 아는 인물의 호감도 */
  bonds?: Bond[]
  /** 인지도. 없으면 records.ts가 한 번 채운다. */
  renown?: Renown
  /** 무기 분류마다 강화 단계와 이번에 두드려 볼 수 있는지 */
  forge?: ForgeBook
  /** 스킬 만들기가 열렸는지. 없으면 아직이고, 그때는 화면 어디에도 알리지 않는다. */
  skillMaking?: boolean
  /** 합쳐서 만든 것. 세 개까지이고 다시 배분하면 비운다. */
  made?: Made[]
  /** 옮기면서 빠진 무기 때문에 돌려받은 재력. 있으면 다시 돌려주지 않는다. */
  refunded?: number
  /** 시나리오별로 본 엔딩 */
  endings: Record<string, SeenEnding[]>
  /** 끝나지 않은 판. 있으면 성장과 다시 배분하기를 막는다. */
  play: Play | null
}

export type Roster = { characters: Character[]; selectedId: string | null }

export const MAX_CHARACTERS = 3

/** 아직 모험하지 않은 캐릭터의 값 */
export const fresh = { bonus: noPoints, raised: noPoints, hpUps: 0, mindUps: 0, fist: 0, exp: 0, expTotal: 0, expSpent: 0, wealth: 0, reputation: 0, weapons: [] as string[], rewards: [] as string[], tried: [] as string[], endings: {}, play: null }

// 예전 룰의 캐릭터(temp-characters)에는 종족과 능력치가 없어 쓸 수 없다. 지우지 않고 그대로 둔다.
const KEY = 'temp-characters-2'
const BEFORE_FORGE = 'temp-characters-2-before-forge'

const UNREADABLE = 'temp-characters-2-unreadable'

/** 저장된 캐릭터가 있는데 읽지 못했고 따로 남겨 두지도 못했으면 true. 이때는 덮어쓰지 않는다. */
let locked = false

export function loadRoster(): Roster {
  locked = false
  let saved: string | null = null
  try {
    saved = localStorage.getItem(KEY)
    if (saved === null) return { characters: [], selectedId: null }
    const roster = JSON.parse(saved) as Roster
    const kept = keepOriginal(roster, saved)
    const before = originals()
    // 재력이 없던 때의 캐릭터는 재력 0, 산 무기 없음으로 채운다.
    return { ...roster, characters: roster.characters.map((one) => {
      const filled = { ...one, wealth: one.wealth ?? 0, reputation: one.reputation ?? 0, fist: keptFist(one), weapons: (one.weapons ?? []).map(weaponNamed), rewards: one.rewards ?? [], tried: one.tried ?? [] }
      if (!filled.forge) return kept ? openForge(filled) : filled
      // 재력을 돌려주기 전에 이미 옮긴 캐릭터는 옮기기 전의 것을 보고 돌려준다.
      const old = before.find(({ id, forge }) => id === one.id && !forge)
      return old ? refund(filled, (old.weapons ?? []).map(weaponNamed)) : filled
    }) }
  } catch {
    locked = !putAside(saved)
    return { characters: [], selectedId: null }
  }
}

/** 무기를 강화 단계로 옮기기 전의 것을 한 번 그대로 남겨 둔다. 남기지 못했으면 false이고, 그때는 옮기지 않는다. */
function keepOriginal(roster: Roster, saved: string): boolean {
  if (!roster.characters.some((one) => !one.forge && one.weapons?.length)) return true
  try {
    if (!localStorage.getItem(BEFORE_FORGE)) localStorage.setItem(BEFORE_FORGE, saved)
    return true
  } catch {
    return false
  }
}

function originals(): Character[] {
  try {
    return (JSON.parse(localStorage.getItem(BEFORE_FORGE) ?? 'null') as Roster | null)?.characters ?? []
  } catch {
    return []
  }
}

/** 읽지 못한 글을 다른 칸에 남겨 둔다. 이미 다른 글이 있으면 그것도 덮어쓰지 않는다. */
function putAside(saved: string | null): boolean {
  if (saved === null) return false
  try {
    const old = localStorage.getItem(UNREADABLE)
    if (old === null) localStorage.setItem(UNREADABLE, saved)
    return old === null || old === saved
  } catch {
    return false
  }
}

export function saveRoster(roster: Roster) {
  if (locked) return
  try {
    localStorage.setItem(KEY, JSON.stringify(roster))
  } catch {
    // 저장하지 못해도 이번에 켜 둔 동안은 쓸 수 있다.
  }
  pushRoster(roster)
}
