// 제미나이 켜기와 끄기. 만 18세인지와 동의는 서버가 따진다. 생년월일은 보내기만 하고 적어 두지 않는다.
import { callApi } from './api.ts'
import { loadSession, signupAgePass } from './account.ts'
import { agreeReport } from './report.ts'

export type GeminiState = {
  on: boolean
  /** 서버에 적힌 만 18세 확인 결과. true면 켤 때 생년월일을 다시 묻지 않는다. */
  adult: boolean
  /** 이상해요 보내기 동의. 없으면 제미나이를 켤 수 없다. */
  report: boolean
  minAge: number
  notice: string[]
  terms: string
  live: boolean
  /** 로그인할 때 묻지 않는 계정(관리자) */
  quiet?: boolean
}

export function getGemini() {
  return callApi<GeminiState>('getGemini', { session: loadSession() ?? undefined })
}

/** 생년월일은 서버에 결과가 없을 때만 보낸다. */
export function turnOnGemini(birth: string | null, terms: string) {
  return callApi<{ on: boolean }>('setGemini', { session: loadSession() ?? undefined, on: true, ...(birth ? { birth } : {}), agreed: true, terms })
}

export function turnOffGemini() {
  return callApi<{ on: boolean }>('setGemini', { session: loadSession() ?? undefined, on: false })
}

/** 이상해요 보내기 동의를 서버에 적거나 끈다. 끄면 제미나이도 함께 꺼진다. 대화는 이상해요 버튼을 누를 때만 간다. */
export function setReportConsent(on: boolean) {
  return callApi<{ report: boolean; on?: boolean }>('setReport', { session: loadSession() ?? undefined, on })
}

// ── 로그인할 때 묻기 ─────────────────────────────────────────

/** 가입 화면에서 고른 것. 닉네임을 정해 계정이 생길 때까지만 메모리에 둔다. 생년월일은 여기에 없다(서버가 가입 때 확인한 결과를 쓴다). */
let pendingSignup: { gemini: boolean; report: boolean } | null = null

export function rememberSignup(choice: { gemini: boolean; report: boolean } | null) {
  pendingSignup = choice
}

/** 화면에서 체크 칸을 보일지 정하는 어림이다. 만 18세인지는 서버가 다시 따진다. */
export function adultHint(birth: string, minAge: number, today = new Date()) {
  const [y, m, d] = birth.split('-').map(Number)
  let age = today.getFullYear() - y
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--
  return age >= minAge
}

/** 닉네임을 정해 계정이 생긴 뒤에 부른다. 이상해요 동의를 서버에 적고, 가입 때의 나이 확인 결과를 받아 적은 뒤, 고른 사람만 제미나이를 켠다. 실패해도 가입은 그대로다. */
export async function applyPendingSignup() {
  const choice = pendingSignup
  pendingSignup = null
  if (!choice) return
  const session = loadSession() ?? undefined
  try {
    if (choice.report) {
      await callApi('setReport', { session, on: true, agePass: signupAgePass() })
      agreeReport()
    }
  } catch {
    // 동의를 적지 못했으면 내 계정에서 다시 켜면 된다.
  }
  try {
    if (!choice.gemini || !choice.report) return
    const state = await getGemini()
    if (state.live && !state.quiet) await callApi('setGemini', { session, on: true, agePass: signupAgePass(), agreed: true, terms: state.terms })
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
    return state.live && !state.on && !state.quiet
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
