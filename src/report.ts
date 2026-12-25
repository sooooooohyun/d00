// “이상해요”: GM의 이상한 말 하나를 서버에 보낸다. 앞뒤 대화는 서버가 자기 기록에서 붙인다.
import { callApi } from './api.ts'
import type { Entry } from './sampleSession.ts'

/** 신고할 수 있는 글: GM의 이야기와 NPC의 말. 서버가 번호(seq)를 붙여 보낸 것만 된다. */
export const canReport = (entry: Entry) =>
  entry.seq !== undefined && !entry.tip && (entry.kind === '묘사' || (entry.kind === '대사' && Boolean(entry.npc)))

/** 짧은 메모는 선택이다. */
export const NOTE_MAX = 100

export function reportOdd(playId: string, seq: number, note: string) {
  return callApi<{ saved: boolean }>('reportOdd', { playId, seq, note: note.trim().slice(0, NOTE_MAX) })
}
