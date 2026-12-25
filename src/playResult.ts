import type { SeenEnding } from './characters.ts'
import type { Over } from './play.ts'
import type { Entry } from './sampleSession.ts'

/** 채팅 화면이 판을 끝내며 넘기는 값. 경험치와 엔딩은 서버가 정한다. */
export type Ending = {
  over: Over
  /** 끝날 때까지 공개하지 않은 비밀 주사위. 동료의 것은 text가 빈칸이다. */
  secrets: Entry[]
  /** 혼자서 여럿을 조종했으면 캐릭터마다의 결과. 파티 순서대로 */
  members?: MemberOver[]
}

export type MemberOver = { characterId: string; name: string; job: string; over: Over; seenEndings?: SeenEnding[] }

/** 결과 화면에 보이는 값 */
export type PlayResult = Ending & {
  characterId: string
  title: string
  party: boolean
  /** 이번 판까지 이 시나리오에서 본 엔딩. 이 값이 생기기 전에 열어 둔 결과 화면에는 없다. */
  seenEndings?: SeenEnding[]
}
