// 이야기 속 가게의 구매 창에 쓰는 값. 서버의 shop-window.js가 보낸다.
import type { Move, PlayState } from './play.ts'

/** left는 더 살 수 있는 개수(없으면 제한 없음), blocked는 골드 말고 다른 까닭으로 못 살 때 그 까닭 */
export type Goods = { id: string; name: string; price: number; text: string; left?: number; blocked?: string }

/** 지금 있는 곳의 가게. open이면 이번 답에서 창을 연다. */
export type Shop = { name: string; keeper?: string; line?: string; open?: boolean; goods: Goods[] }

export const shopOf = (state: PlayState | null) => state?.shop ?? null

export const buyMove = (targetId: string): Move => ({ type: '사기', targetId })

/** 못 사는 까닭. 살 수 있으면 null. 서버가 다시 확인한다. */
export function cannotBuyGoods({ price, left, blocked }: Goods, gold: number): string | null {
  if (blocked) return blocked
  if (left === 0) return '더 살 수 없어요'
  return price > gold ? `${price - gold}골드 모자라요` : null
}
