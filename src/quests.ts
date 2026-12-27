// 새로 열린 시나리오를 게임의 새 의뢰처럼 알린다. 무엇을 이미 알렸는지는 이 기기에만 저장한다.
import { isInLaterBook } from './books.ts'
import type { Character } from './characters.ts'
import type { Scenario } from './play.ts'

/** 캐릭터마다: 목록에 들어온 적이 있는 시나리오와 시작해 본 시나리오 */
type Known = { arrived: string[]; started: string[] }

const KEY = 'quests'

function loadAll(): Record<string, Known> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Known>
  } catch {
    return {}
  }
}

function add(characterId: string, what: keyof Known, ids: string[]) {
  const all = loadAll()
  const known = all[characterId] ?? { arrived: [], started: [] }
  const added = { ...known, [what]: [...new Set([...known[what], ...ids])] }
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, [characterId]: added }))
  } catch {
    // 저장하지 못하면 다음에 한 번 더 알린다.
  }
}

/**
 * fresh: 아직 시작해 보지 않아 느낌표를 붙일 것
 * arriving: 그 가운데 이번에 처음 보이는 것. 차례로 미끄러져 들어온다.
 * 처음부터 열려 있던 시나리오는 알리지 않는다.
 */
export function newQuests(character: Character | undefined, opened: Scenario[]): { fresh: string[]; arriving: string[] } {
  if (!character) return { fresh: [], arriving: [] }
  const { arrived, started } = loadAll()[character.id] ?? { arrived: [], started: [] }
  const fresh = opened
    .filter(({ id, needs }) => (needs || isInLaterBook(id)) && !started.includes(id) && !character.endings[id]?.length)
    .map(({ id }) => id)
  return { fresh, arriving: fresh.filter((id) => !arrived.includes(id)) }
}

/** 이 캐릭터의 목록에 나온 적이 있는 시나리오. 조건이 나중에 늘어도 서버가 다시 잠그지 않는 데 쓴다. */
export function openedBefore(characterId: string): string[] {
  const { arrived, started } = loadAll()[characterId] ?? { arrived: [], started: [] }
  return [...new Set([...arrived, ...started])]
}

export function markArrived(characterId: string, ids: string[]) {
  add(characterId, 'arrived', ids)
}

export function markStarted(characterId: string, id: string) {
  add(characterId, 'started', [id])
}
