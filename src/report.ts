// “이상해요”: GM의 이상한 말 하나를 서버에 보낸다. 앞뒤 대화는 서버가 자기 기록에서 붙인다.
import { loadAccount } from './account.ts'
import { callApi } from './api.ts'
import type { Entry } from './sampleSession.ts'

/** 신고할 수 있는 글: GM의 이야기와 NPC의 말. 서버가 번호(seq)를 붙여 보낸 것만 된다. */
export const canReport = (entry: Entry) =>
  entry.seq !== undefined && !entry.tip && (entry.kind === '묘사' || (entry.kind === '대사' && Boolean(entry.npc)))

/** 짧은 메모는 선택이다. */
export const NOTE_MAX = 100

/**
 * 동의는 처음 한 번만 받는다. 내용을 적을 수 있게 창은 누를 때마다 연다. 동의는 계정마다 이 브라우저에만 적어 둔다(서버에는 없다).
 * 다른 기기에서는 한 번 더 묻는다. 동의하지 않으면 보내지 않는다.
 */
const agreeKey = () => {
  const account = loadAccount()
  return `report-agreed:${account ? `${account.nickname}#${account.tag}` : 'guest'}`
}

export function reportAgreed() {
  try { return localStorage.getItem(agreeKey()) === '1' } catch { return false }
}

export function agreeReport() {
  try { localStorage.setItem(agreeKey(), '1') } catch { /* 적지 못하면 다음에 다시 묻는다 */ }
}

export function reportOdd(playId: string, seq: number, note: string) {
  return callApi<{ saved: boolean }>('reportOdd', { playId, seq, note: note.trim().slice(0, NOTE_MAX) })
}
