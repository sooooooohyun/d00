// 여러 기기가 모이는 방. 서버(backend/room.js)에 방을 만들고, 들어가고, 판을 주고받는다.
// 어느 방에 있는지는 이 기기에 적어 두어 앱을 다시 열어도 이어 한다. 서버가 방을 닫았으면 지운다.
import { loadSession } from './account.ts'
import { callApi } from './api.ts'
import type { Character } from './characters.ts'
import { sentOf, type Move, type PlayAnswer, type QuitCost, type Scenario } from './play.ts'

const KEY = 'room-code'

/** 이 기기가 들어가 있는 방의 코드 */
export function loadRoomCode(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function saveRoomCode(code: string | null) {
  try {
    if (code) localStorage.setItem(KEY, code)
    else localStorage.removeItem(KEY)
  } catch {
    // 적지 못하면 다음에 앱을 열었을 때 이어 하기 버튼이 없을 뿐이다.
  }
}

export type RoomMember = {
  nickname: string
  /** 같은 닉네임을 구별하는 네 자리 숫자 */
  tag: string
  host: boolean
  me: boolean
  /** 나갔다. 판이 시작된 뒤에만 남는다. */
  left: boolean
  /** 소식이 한참 없다. */
  away: boolean
  /** 판이 시작된 뒤 이 사람의 캐릭터가 맡은 자리(PartyMember의 id) */
  seat: string | null
  character: { name: string; race: string; job: string }
}

export type RoomChat = { n: number; who: string; text: string }

export type RoomView = {
  code: string
  ver: number
  status: 'lobby' | 'playing' | 'ended'
  scenarioId: string
  title: string
  players: { min: number; max: number }
  members: RoomMember[]
  host: boolean
  chat: RoomChat[]
  /** 시작한 뒤에만 있다. 내 자리에서 본 판이다. */
  play: (PlayAnswer & { accepted?: boolean }) | null
}

/** 달라진 것이 없을 때의 가벼운 답 */
export type RoomSame = { same: true; ver: number; members: RoomMember[] }

const auth = () => ({ session: loadSession() ?? undefined })

/** 방을 만들 캐릭터에게 열린 시나리오. 혼자 하던 시나리오도 들어 있다. */
export function getRoomScenarios(character?: Character) {
  const sent = character && sentOf('', character)
  return callApi<Scenario[]>('getRoomScenarios', { ...auth(), seen: sent?.seen, renown: sent?.renown, opened: sent?.opened })
}

export function createRoom(scenarioId: string, character: Character, weapon: string) {
  return callApi<RoomView>('createRoom', { ...auth(), scenarioId, weapon, character: { ...sentOf(scenarioId, character), id: character.id } })
}

/** 코드를 넣으면 어느 시나리오의 방인지 먼저 본다. 들어가지는 않는다. */
export const peekRoom = (code: string) => callApi<{ code: string; scenarioId: string; title: string; players: { min: number; max: number }; count: number; host: string }>('peekRoom', { ...auth(), code })

export function joinRoom(code: string, character: Character, weapon: string, scenarioId: string) {
  return callApi<RoomView>('joinRoom', { ...auth(), code, weapon, character: { ...sentOf(scenarioId, character), id: character.id } })
}

export const startRoom = (code: string) => callApi<RoomView>('startRoom', { ...auth(), code })

/** 나가면 판 도중이면 포기가 된다. cost는 이 캐릭터가 잃을 것 */
export const leaveRoom = (code: string) => callApi<{ left: true; cost: Omit<QuitCost, 'members'> | null }>('leaveRoom', { ...auth(), code })

export const getMyRoom = () => callApi<{ code: string | null }>('getMyRoom', auth())

export const chatRoom = (code: string, text: string) => callApi<RoomView>('chatRoom', { ...auth(), code, text })

/** ver를 보내면 달라진 것이 없을 때 가볍게 온다. */
export function getRoom(code: string, since?: { ver: number; seq: number }) {
  return callApi<RoomView | RoomSame>('getRoom', { ...auth(), code, ver: since?.ver, sinceSeq: since?.seq ?? 0 })
}

/** 방의 판에서 한 번 행동한다. accepted가 false면 그 사이에 판이 바뀌었거나 되돌려진 것이다. */
export async function roomAct(code: string, { state, seq }: PlayAnswer, move: Move) {
  const view = await callApi<RoomView>('roomAct', { ...auth(), ...move, code, turnNo: state.turnNo, sinceSeq: seq })
  return { view, answer: { ...view.play!, accepted: view.play!.accepted !== false } }
}

export const isSame = (view: RoomView | RoomSame): view is RoomSame => 'same' in view
