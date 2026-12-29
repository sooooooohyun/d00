// 구글 로그인, 닉네임, 계정에 캐릭터 저장, 탈퇴. 닉네임과 뒤의 숫자는 서버가 정하고, 이 브라우저에는 받은 것을 적어 둔다.
import { callApi, ApiError } from './api.ts'
import type { Character, Roster } from './characters.ts'

/** tag는 닉네임이 겹쳐도 구분하려고 서버가 붙이는 숫자 네 자리 */
export type Account = {
  nickname: string
  tag: string
  /** 나이 확인을 마쳤는지. 생년월일은 적지 않는다. */
  ageOk?: boolean
  /** 서버가 관리자라고 알려 준 계정. 화면에서 파티 연습을 보여 주는 데만 쓰고, 서버가 다시 확인한다. */
  admin?: boolean
}

const KEY = 'temp-account'
/** 서버가 준 로그인 표. 30일 동안 쓰고, 풀리면 다시 로그인한다. */
const SESSION_KEY = 'session'

/** 서버가 나이를 확인하고 준 표. 닉네임을 정할 때 함께 보낸다. */
let agePass = ''

/** 가입할 때 나이 확인을 마친 표. 서버가 그 결과(만 18세 이상인지)를 다시 보게 넘길 때만 쓴다. */
export const signupAgePass = () => agePass

export const MIN_NICKNAME = 2
export const MAX_NICKNAME = 10

export function loadAccount(): Account | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Account | null
  } catch {
    return null
  }
}

export function loadSession(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY)
  } catch {
    return null
  }
}

function keepSession(session: string | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, session)
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // 저장하지 못하면 다음에 들어올 때 다시 로그인한다.
  }
}

/** 이 브라우저의 캐릭터와 그 사본, 만들던 캐릭터, 연습 동료, 퀘스트 기록. 화면 설정(밝기, 주사위)은 남긴다. */
const CHARACTER_KEYS = ['temp-characters-2', 'temp-characters-2-before-login', 'temp-characters-2-before-forge', 'temp-characters-2-unreadable', 'character-draft', 'practice-party', 'quests']

export function wipeLocalCharacters() {
  for (const key of CHARACTER_KEYS) {
    try {
      localStorage.removeItem(key)
    } catch {
      // 지우지 못해도 로그인 표가 없으면 계정으로 올라가지 않는다.
    }
  }
}

export function forgetAccount() {
  keepSession(null)
  try {
    localStorage.removeItem(KEY)
  } catch {
    // 지우지 못해도 로그인 표가 없으면 쓸 수 없다.
  }
}

/** 로그인한 계정. 로그인 표가 없으면 로그인한 것이 아니다. */
export function loadSignedIn(): Account | null {
  return loadSession() ? loadAccount() : null
}

export type LoginResult = { newcomer: boolean; account: Account | null; characters: Character[] | null }

/** 구글 로그인 표를 서버에 보여 준다. 이 브라우저에 있던 캐릭터를 함께 보내서 계정으로 옮긴다. */
export async function loginGoogle(idToken: string, local: Roster): Promise<LoginResult> {
  const answer = await callApi<{ session: string; user: Account | null; roster: Character[] | null; admin: boolean }>('loginGoogle', { idToken, roster: local.characters })
  keepSession(answer.session)
  if (!answer.user) {
    // 처음이면 닉네임을 정할 때까지 계정이 없다. 임시 계정이 남아 있으면 지운다.
    try { localStorage.removeItem(KEY) } catch { /* 위와 같다 */ }
    return { newcomer: true, account: null, characters: null }
  }
  const account = { ...answer.user, admin: answer.admin }
  keepAccount(account)
  return { newcomer: false, account, characters: answer.roster }
}

/** 로그인할 때 이 브라우저의 캐릭터를 한 번 따로 남겨 둔다. 이미 있으면 덮어쓰지 않는다. */
export function backUpBeforeLogin() {
  try {
    const saved = localStorage.getItem('temp-characters-2')
    if (saved && !localStorage.getItem('temp-characters-2-before-login')) localStorage.setItem('temp-characters-2-before-login', saved)
  } catch {
    // 남기지 못해도 서버가 옮긴 것은 합쳐서 받는다.
  }
}

let latest: Roster | null = null, timer: ReturnType<typeof setTimeout> | undefined, failed = false

/** 캐릭터가 바뀔 때마다 부른다. 로그인했으면 잠시 뒤 계정에 모아서 저장한다. */
export function pushRoster(roster: Roster) {
  if (!loadSession()) return
  latest = roster
  clearTimeout(timer)
  timer = setTimeout(() => void sendRoster().catch(() => {}), 1200)
}

/** 바로 저장한다. 저장하지 못하면 오류를 던진다. */
export async function sendRoster(roster = latest, keepalive = false) {
  clearTimeout(timer)
  const session = loadSession()
  if (!session || !roster) return
  try {
    await callApi('saveRoster', { session, roster: roster.characters }, keepalive)
    if (latest === roster) latest = null
    failed = false
  } catch (error) {
    if (lostSession(error)) throw error
    failed = true
    throw error
  }
}

/** 로그인이 풀렸거나 계정이 없어졌으면 정리하고 true */
function lostSession(error: unknown) {
  if (!(error instanceof ApiError) || !['BAD_SESSION', 'NO_ACCOUNT'].includes(error.code)) return false
  // 닉네임까지 정한 계정이 서버에 없으면 다른 기기에서 탈퇴한 것이다. 이 기기의 캐릭터도 지워서 새 계정으로 올라가지 않게 한다.
  // 로그인 표만 풀렸을 때는 캐릭터가 이 브라우저에 그대로 있다.
  if (error.code === 'NO_ACCOUNT' && loadAccount()) wipeLocalCharacters()
  forgetAccount()
  latest = null
  window.dispatchEvent(new Event('session-lost'))
  return true
}

/**
 * 계정에 저장된 캐릭터를 받아 온다. 다른 기기에서 지우거나 바꾼 것을 따라가려고 앱을 열 때 한 번 부른다.
 * 아직 저장하지 못한 것이 있거나 받지 못하면 null이다.
 */
export async function fetchRoster(): Promise<Character[] | null> {
  const session = loadSession()
  if (!session || unsaved()) return null
  try {
    return (await callApi<{ roster: Character[] }>('getRoster', { session })).roster
  } catch (error) {
    lostSession(error)
    return null
  }
}

// 화면이 닫히거나 숨겨질 때 아직 안 보낸 캐릭터를 바로 보낸다. 지운 캐릭터가 다시 살아나지 않게 한다.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && latest) void sendRoster(latest, true).catch(() => {})
  })
}

/** 저장하지 못한 것이 있는지 */
export const unsaved = () => failed || latest !== null

/** 로그아웃. 계정에 저장하지 못한 것이 있으면 하지 않는다. 이 브라우저의 캐릭터는 지운다. 다음 사람의 계정으로 옮겨 가지 않게 하려는 것이다. */
export async function logout() {
  if (latest) await sendRoster()
  forgetAccount()
  wipeLocalCharacters()
}

/** 탈퇴. 서버의 계정 정보, 캐릭터, 엔딩 기록, 진행한 판을 바로 지운다. 이 브라우저의 캐릭터와 사본도 함께 지운다. */
export async function withdrawAccount() {
  const session = loadSession()
  if (!session) throw new ApiError('BAD_SESSION', '로그인이 풀렸어요. 다시 로그인해 주세요.')
  await callApi('withdraw', { session })
  latest = null
  clearTimeout(timer)
  forgetAccount()
  wipeLocalCharacters()
}

/** 로그인한 사람이 닉네임을 바꾼다. 숫자는 서버가 정해 돌려준다. 계정과 이 브라우저의 기록을 함께 고친다. */
export async function changeNickname(nickname: string): Promise<Account> {
  const session = loadSession()
  if (!session) throw new ApiError('BAD_SESSION', '로그인이 풀렸어요. 다시 로그인해 주세요.')
  try {
    const changed = await callApi<{ nickname: string; tag: string }>('changeNickname', { session, nickname })
    const account = { ...(loadAccount() ?? {}), ...changed, ageOk: true }
    keepAccount(account)
    return account
  } catch (error) {
    lostSession(error)
    throw error
  }
}

export async function saveNickname(nickname: string): Promise<Account> {
  const account = await callApi<Account>('setNickname', { nickname, agePass, session: loadSession() ?? undefined })
  keepAccount(account)
  return account
}

function keepAccount(account: Account) {
  try {
    localStorage.setItem(KEY, JSON.stringify(account))
  } catch {
    // 저장하지 못하면 다음에 들어올 때 다시 정한다.
  }
}

/** 나이 확인이 없던 때 만든 계정에 확인했다는 표시를 남긴다. */
export function markAge(account: Account): Account {
  const marked = { ...account, ageOk: true }
  keepAccount(marked)
  return marked
}

/** 앞뒤 빈칸을 없애고 가운데 빈칸은 하나로 줄인다. */
export const tidyNickname = (typed: string) => typed.normalize('NFC').replace(/\s+/g, ' ').trim()

/** 쓸 수 없는 까닭. 쓸 수 있으면 null. 서버도 다시 확인한다. */
export function nicknameProblem(nickname: string): string | null {
  const { length } = [...nickname]
  if (length < MIN_NICKNAME || length > MAX_NICKNAME) return `${MIN_NICKNAME}~${MAX_NICKNAME}자로 적어 주세요.`
  if (!/^[\p{L}\p{N}_ -]+$/u.test(nickname)) return '글자, 숫자, 빈칸, -, _만 쓸 수 있어요.'
  return null
}

/** 생년월일 확인. 만 나이는 서버가 따진다. 생년월일은 보내기만 하고 어디에도 적어 두지 않는다. */
export async function checkAge(birth: string) {
  agePass = (await callApi<{ allowed: true; pass: string }>('checkAge', { birth })).pass
}

/** 있는 날짜인지, 오늘 이전인지. 나이 기준은 여기서 따지지 않는다. */
export function birthProblem(year: string, month: string, day: string): { birth: string } | { problem: string } {
  const [y, m, d] = [Number(year), Number(month), Number(day)]
  const date = new Date(y, m - 1, d)
  const real = Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d)
    && year.length === 4 && y >= 1900 && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
  if (!real || date > new Date()) return { problem: '생년월일을 다시 확인해 주세요.' }
  return { birth: `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` }
}
