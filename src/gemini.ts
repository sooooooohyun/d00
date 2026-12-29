// 제미나이 켜기와 끄기. 만 18세인지와 동의는 서버가 따진다. 생년월일은 보내기만 하고 적어 두지 않는다.
import { callApi } from './api.ts'
import { loadSession } from './account.ts'

export type GeminiState = { on: boolean; minAge: number; notice: string[]; terms: string; live: boolean }

export function getGemini() {
  return callApi<GeminiState>('getGemini', { session: loadSession() ?? undefined })
}

export function turnOnGemini(birth: string, terms: string) {
  return callApi<{ on: boolean }>('setGemini', { session: loadSession() ?? undefined, on: true, birth, agreed: true, terms })
}

export function turnOffGemini() {
  return callApi<{ on: boolean }>('setGemini', { session: loadSession() ?? undefined, on: false })
}

// ── 로그인할 때 묻기 ─────────────────────────────────────────

/** 가입하는 동안만 메모리에 둔다. 나이 확인에서 동의에 체크한 사람의 생년월일이고, 쓰자마자 지운다. 어디에도 적지 않는다. */
let pendingBirth: string | null = null

export function rememberBirth(birth: string | null) {
  pendingBirth = birth
}

/** 화면에서 체크 칸을 보여 줄지 정하는 어림이다. 만 18세인지는 서버가 다시 따진다. */
export function adultHint(birth: string, minAge: number, today = new Date()) {
  const [y, m, d] = birth.split('-').map(Number)
  let age = today.getFullYear() - y
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--
  return age >= minAge
}

/** 닉네임을 정해 계정이 생긴 뒤에 부른다. 실패해도 가입은 그대로이고 제미나이만 꺼져 있다. */
export async function applyPendingGemini() {
  const birth = pendingBirth
  pendingBirth = null
  if (!birth) return
  try {
    const state = await getGemini()
    if (state.live) await turnOnGemini(birth, state.terms)
  } catch {
    // 켜지 못했으면 내 계정에서 다시 켜면 된다.
  }
}

const askedKey = (nickname: string, tag: string) => `gemini-asked:${nickname}#${tag}`

/** 이미 가입한 계정에게는 한 번만 묻는다. 거절해도 다시 묻지 않는다. 이 브라우저에만 적어 둔다. */
export async function shouldAskGemini(account: { nickname: string; tag: string }) {
  try {
    if (localStorage.getItem(askedKey(account.nickname, account.tag))) return false
    const state = await getGemini()
    return state.live && !state.on
  } catch {
    return false
  }
}

export function markGeminiAsked(account: { nickname: string; tag: string }) {
  try {
    localStorage.setItem(askedKey(account.nickname, account.tag), '1')
  } catch {
    // 적지 못하면 다음에 한 번 더 물을 수 있다.
  }
}
