// 임시 예시 데이터. 혼자 하기는 서버를 쓰고, 방을 서버에 연결하면 이 파일은 지운다.
import type { SharedFace } from './NpcFace.tsx'
import type { Character } from './characters.ts'
import type { Item } from './play.ts'
import { totalsOf, type SkillName } from './rules.ts'
import { judge } from './tempDice.ts'

export type Entry = {
  id: number
  /** 서버가 붙이는 글 번호. ‘이상해요’를 보낼 때 이것을 쓴다. */
  seq?: number
  kind: '묘사' | '대사' | '선언' | '주사위' | '알림'
  /** 캐릭터 이름. GM이면 비운다. 캐릭터 이름을 GM으로 지어도 헷갈리지 않는다. */
  speaker?: string
  /** NPC의 대사. 주요 인물은 그림, 잠깐 나오는 단역은 실루엣이다. */
  npc?: '주요' | '단역'
  /** NPC가 돌려쓰는 얼굴. 주점 주인은 어느 마을에서나 같다. */
  face?: SharedFace
  text: string
  /** 주사위일 때 성공 단계. 서버가 정해서 보낸다. */
  result?: '대성공' | '극단적 성공' | '어려운 성공' | '보통 성공' | '실패' | '대실패'
  /** 비밀 주사위. 굴린 사람에게만 text와 result가 오고, 다른 사람에게는 text가 빈칸으로 온다. GM이 굴린 것은 늘 빈칸이다. */
  secret?: boolean
  /** 비밀 주사위와 함께 숨겼던 선언. 공개하면 결과와 같이 보인다. */
  declared?: string
  /** 대성공이 나와 판이 끝난 뒤 1 오를 기능. 비밀 주사위와 함께 숨는다. */
  grown?: SkillName
  /** 글 속에서 주사위로 정해진 말과 그 주사위. 예: 2마리, 1d5+1 = 2 */
  rolled?: { text: string; dice: string }[]
  /** 핸드아웃을 받았거나 새로 적혔다는 알림이면 그 핸드아웃의 id */
  handoutId?: string
  /** 그 핸드아웃이 이 자리에서 뒤집혔다. 글 속에 카드를 놓고 뒤집어 보인다. */
  flip?: boolean
  /** 다음 주사위와 함께 구른다. */
  pair?: boolean
  /** 가방에 넣었다는 알림이면 그때의 가방. 파티면 itemsOf가 누구의 가방인지 알려 준다. */
  items?: Item[]
  itemsOf?: string
  /** GM이 게임 방법을 알려 주는 말. 이야기와 나눠 작은 카드로 보인다. */
  tip?: boolean
  /** 전투 중의 글. 주사위를 짧게 굴린다. */
  combat?: boolean
}

export type Chat = { id: number; nickname: string; text: string }

export type Member = {
  name: string
  job: string
  hp: number
  hpMax: number
  mind: number
  mindMax: number
  ready: boolean
}

export type Handout = {
  id: string
  title: string
  owner: string
  mine: boolean
  front: string
  /** 이야기 속에서 뒤집혀 뒷면부터 보인다. */
  turned?: boolean
  hasSecret: boolean
  /** 볼 수 있는 사람에게만 온다. */
  secret?: string
  revealed: boolean
  /** 얻은 방법 */
  how?: string
  /** 인물에게 내밀 수 있는 증거 */
  evidence?: boolean
  /** 만난 NPC의 카드. 제목이 이름이다. */
  npc?: boolean
  face?: SharedFace
}

export const status = { place: '무너진 갱도', threat: 3, threatMax: 12 }

const friends: Member[] = [
  { name: '보른', job: '전사', hp: 16, hpMax: 26, mind: 50, mindMax: 50, ready: true },
  { name: '세라', job: '성직자', hp: 20, hpMax: 20, mind: 54, mindMax: 60, ready: false },
]

export const actions: { label: string; skill: SkillName; cost: string }[] = [
  { label: '발자국 살피기', skill: '관찰', cost: '불안' },
  { label: '상자 자물쇠 따기', skill: '열쇠따기', cost: '부상' },
  { label: '고블린 달래기', skill: '말재주', cost: '소란' },
]

/** 체력과 이성치는 새 모험을 시작할 때 가득 찬다. */
export function partyOf(me: Character): Member[] {
  const { name, job } = me
  const { hp, mind } = totalsOf(me)
  return [{ name, job, hp, hpMax: hp, mind, mindMax: mind, ready: false }, ...friends]
}

/** 예시 대화에 나오는 내 주사위. 눈은 정해 두고 결과만 내 기능치로 정한다. */
function myDice(me: Character, skill: '은밀행동' | '관찰', roll: number) {
  const value = totalsOf(me).skills[skill]
  return { kind: '주사위' as const, speaker: me.name, text: `${skill} ${value}, 1d100 = ${roll}`, result: judge(value, roll) }
}

export function entriesOf(me: Character): Entry[] {
  return [
    { id: 1, kind: '묘사', text: '무너진 갱도 앞에 고블린 하나가 졸고 있다. 그 뒤로 낡은 상자가 보인다.' },
    { id: 2, kind: '대사', speaker: me.name, text: '쉿, 내가 먼저 갈게.' },
    { id: 3, kind: '선언', speaker: me.name, text: '고블린 옆을 몰래 지나간다. (은밀행동)' },
    // 은밀행동이 20이어도 성공하는 눈이라 다음 묘사와 어긋나지 않는다.
    { id: 4, ...myDice(me, '은밀행동', 8) },
    { id: 5, kind: '묘사', text: '발소리 하나 내지 않고 상자 앞에 닿았다. 상자 위에 젖은 편지가 놓여 있다.' },
    { id: 6, kind: '알림', text: '핸드아웃 ‘젖은 편지’를 얻었다.' },
    { id: 7, kind: '주사위', text: '', secret: true },
    { id: 8, kind: '대사', speaker: '졸던 고블린', npc: '단역', text: '음냐… 열쇠는 안 줘…' },
    { id: 9, kind: '대사', speaker: '보른', text: '깨면 내가 말을 걸어 보지.' },
    { id: 10, kind: '선언', speaker: '보른', text: '잠꼬대하는 고블린에게 말을 건다. (말재주)' },
    { id: 11, kind: '주사위', speaker: '보른', text: '말재주 40, 1d100 = 72', result: '실패' },
    { id: 12, kind: '알림', text: '소란: 위협이 1 올랐다.' },
    { id: 13, kind: '주사위', speaker: '보른', text: '', secret: true },
    { id: 14, ...myDice(me, '관찰', 27), secret: true, declared: '보른의 짐을 슬쩍 살핀다. (관찰)' },
  ]
}

export const firstChats: Chat[] = [
  { id: 1, nickname: '감자', text: '아 72 뭐야ㅋㅋㅋ' },
  { id: 2, nickname: '하늘', text: '다음엔 내가 도와줄게' },
]

export function handoutsOf(me: Character): Handout[] {
  return [
    {
      id: 'letter',
      title: '젖은 편지',
      owner: me.name,
      mine: true,
      front: '“종이 울리면 아래로 내려오지 마라.” 나머지는 번져서 읽을 수 없다.',
      hasSecret: true,
      secret: `편지의 글씨는 ${me.name}도 아는 사람의 것이다.`,
      revealed: false,
    },
    {
      id: 'order',
      title: '보른의 의뢰서',
      owner: '보른',
      mine: false,
      front: '갱도를 조사하면 보수를 준다는 의뢰서.',
      hasSecret: true,
      revealed: false,
    },
    {
      id: 'map',
      title: '갱도 약도',
      owner: '세라',
      mine: false,
      front: '갈림길 세 곳이 그려진 약도.',
      hasSecret: false,
      revealed: false,
    },
  ]
}
