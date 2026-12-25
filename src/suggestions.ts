import type { PlayState } from './play.ts'

const MOST = 3

export type Suggestion = PlayState['actions'][number]

/**
 * 추천에 보일 것. 증거 내밀기까지 더해 세 개까지다.
 * 실패했거나 골드가 모자란 것은 빼고, 아직 안 한 것을 먼저, 한 것은 오래된 것부터 보인다.
 * 하면 이야기가 끝나는 것(ends)은 맨 뒤로 보낸다.
 * giftOnly면 종족 카드로 굴리지 않고 할 수 있는 것만 보인다.
 * done은 이 판에서 추천으로 한 행동의 id. 나중에 한 것이 뒤에 있다.
 */
export function suggestionsOf({ actions, evidence, gold }: PlayState, done: string[], giftOnly = false): { showEvidence: boolean; actions: Suggestion[] } {
  const showEvidence = !giftOnly && Boolean(evidence?.cards.length)
  return {
    showEvidence,
    actions: actions
      .filter(({ failed, gift, price = 0 }) => !failed && price <= gold && (gift || !giftOnly))
      .sort((a, b) => Number(a.ends ?? false) - Number(b.ends ?? false) || done.lastIndexOf(a.id) - done.lastIndexOf(b.id))
      .slice(0, showEvidence ? MOST - 1 : MOST),
  }
}

const KEY = 'suggesting'

/** 추천은 켜기 전까지 꺼져 있다. 켜거나 끈 것은 이 기기에 남는다. */
export function loadSuggesting() {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

export function saveSuggesting(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // 저장하지 못해도 이번 판에서는 켜고 끌 수 있다.
  }
}
