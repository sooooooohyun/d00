import type { SeenEnding } from './characters.ts'

/**
 * 황금 카드로 보일 진엔딩인지. best는 서버가 정한다.
 * best가 없던 때의 기록은 ‘해결’이 시나리오마다 하나뿐이라 그것이 진엔딩이다.
 */
export function isTrueEnding({ kind, best }: { kind: SeenEnding['kind']; best?: boolean }) {
  return best ?? kind === '해결'
}

/** 엔딩 목록의 한 칸. 못 본 것은 ???로 보인다. */
export type EndingSlot = { name: string; kind?: SeenEnding['kind']; seen: boolean; golden?: boolean }

/**
 * 배드 엔딩은 시크릿이다. 본 것만 이름으로 보이고, 더 있는지와 몇 개인지는 알려 주지 않는다.
 * 그래서 count(‘1/4’처럼 본 수와 전체 수)에서는 몇 개를 보아도 모두 묶어 하나로 센다.
 * star는 시나리오 카드에 다는 별이다. 진엔딩을 봤으면 'true', 배드 엔딩을 뺀 나머지를 모두 봤으면 'all'(황금 별)
 * total은 배드 엔딩까지 더한 전체 수
 */
export function endingSlots(seen: SeenEnding[], total: number, badEndings = 0): { slots: EndingSlot[]; count: string; star: 'true' | 'all' | null } {
  const known = (ending: SeenEnding): EndingSlot => ({ name: ending.name, kind: ending.kind, seen: true, golden: isTrueEnding(ending) })
  const seenBad = seen.filter(({ kind }) => kind === '배드').map(known)
  const seenOthers = seen.filter(({ kind }) => kind !== '배드').map(known)
  const bad = Math.max(badEndings, seenBad.length)
  const others = Math.max(total - bad, seenOthers.length)
  const unseenOthers = Array<EndingSlot>(others - seenOthers.length).fill({ name: '???', seen: false })
  const secret: EndingSlot[] = bad > 0 && seenBad.length === 0 ? [{ name: '배드 엔딩', seen: false }] : seenBad

  return {
    slots: [...seenOthers, ...unseenOthers, ...secret],
    count: `${seenOthers.length + Math.min(seenBad.length, 1)}/${others + Math.min(bad, 1)}`,
    star: others > 0 && seenOthers.length === others ? 'all' : seenOthers.some(({ golden }) => golden) ? 'true' : null,
  }
}
