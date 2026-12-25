// 닉네임과 뒤의 숫자는 서버가 정한다. 임시: 구글 로그인을 붙이기 전까지 받은 것을 이 브라우저에 적어 둔다.
import { callApi } from './api.ts'

/** tag는 닉네임이 겹쳐도 구분하려고 서버가 붙이는 숫자 네 자리 */
export type Account = {
  nickname: string
  tag: string
  /** 나이 확인을 마쳤는지. 생년월일은 적지 않는다. */
  ageOk?: boolean
}

const KEY = 'temp-account'

/** 서버가 나이를 확인하고 준 표. 닉네임을 정할 때 함께 보낸다. */
let agePass = ''

export const MIN_NICKNAME = 2
export const MAX_NICKNAME = 10

export function loadAccount(): Account | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Account | null
  } catch {
    return null
  }
}

export async function saveNickname(nickname: string): Promise<Account> {
  const account = await callApi<Account>('setNickname', { nickname, agePass })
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
