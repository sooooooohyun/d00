// 임시: 시트에 저장하기 전까지 캐릭터의 기록을 서버에 보내 계산하게 하고, 받은 것을 이 브라우저의 캐릭터에 적는다.
import { callApi } from './api.ts'
import type { Bond } from './bonds.ts'
import type { Character } from './characters.ts'
import type { Renown } from './fame.ts'
import type { Strike } from './forge.ts'
import { sentOf } from './play.ts'

/** 인지도가 없던 때의 캐릭터에 이미 본 엔딩만큼 한 번 채운다. 채울 것이 없거나 연결하지 못하면 그대로 준다. */
export async function fillRecords(character: Character): Promise<Character> {
  if (character.renown) return character
  try {
    const got = await callApi<{ renown: Renown; bonds: Bond[] }>('getRecords', { character: sentOf('', character) })
    return { ...character, renown: got.renown, bonds: got.bonds }
  } catch {
    return character
  }
}

/** 무기를 한 번 두드린다. 굴리는 것은 서버다. 받은 것은 growth.ts의 applyStrike로 캐릭터에 적는다. */
export function strikeWeapon(character: Character, kind: string) {
  return callApi<Strike>('forgeWeapon', { kind, character: { ...sentOf('', character), play: character.play ? {} : undefined } })
}
