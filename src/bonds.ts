// 주요 인물의 호감도. 레벨과 경험치는 서버가 계산하고 화면은 보여 주기만 한다.
import type { Character } from './characters.ts'

/**
 * 만나서 이름을 알게 된 주요 인물. 못 만났거나 이름을 모르는 인물은 목록에 없고, 더 있다는 것도 알리지 않는다.
 */
export type Bond = {
  id: string
  name: string
  /** 하는 일. 예: 길드 접수원 */
  role: string
  level: number
  /** 이번 레벨에서 모은 경험치와 다음 레벨까지 필요한 경험치. next가 null이면 가장 높은 레벨이다. */
  exp: number
  next: number | null
}

/** 이번 판에서 오른 양. up은 레벨이 올랐는지 */
export type BondGain = Bond & { gain: number; up: boolean }

/** 주점 주인은 이름을 알게 된 뒤에도 돌려쓰는 얼굴로 보인다. */
export const faceOf = ({ id }: Bond) => (id === 'greta' ? 'innkeeper' : undefined)

/** 호감도가 높은 순서로 준다. */
export function bondsOf(character: Character | undefined): Bond[] {
  return (character?.bonds ?? []).toSorted((a, b) => b.level - a.level || b.exp - a.exp)
}

export function searchBonds(bonds: Bond[], words: string): Bond[] {
  const wanted = plain(words)
  return bonds.filter(({ name, role }) => plain(name + role).includes(wanted))
}

function plain(text: string): string {
  return text.normalize('NFC').replace(/\s/g, '').toLowerCase()
}
