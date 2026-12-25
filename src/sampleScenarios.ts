// 임시 예시 데이터. 함께 하기를 서버에 연결하면 이 파일은 지운다.
import type { Scenario } from './play.ts'

export const scenarios: Scenario[] = [
  { id: 'sample-1', title: '예시 시나리오 1', intro: '시나리오 소개가 들어갈 자리예요.', stars: 1, endings: 4 },
  { id: 'sample-2', title: '예시 시나리오 2', intro: '시나리오 소개가 들어갈 자리예요. 두 줄로 길어지면 이렇게 보여요.', stars: 2, endings: 4 },
  { id: 'sample-3', title: '예시 시나리오 3', intro: '시나리오 소개가 들어갈 자리예요.', stars: 3, endings: 4 },
]
