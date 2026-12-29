// 혼자 하는 판을 서버와 주고받는다. 판정과 수치는 서버가 보낸 것을 보여 주기만 한다.
import type { Shop } from './shop.ts'
import { loadSession } from './account.ts'
import { callApi } from './api.ts'
import type { Bond, BondGain } from './bonds.ts'
import { fresh, type Character, type EndingKind } from './characters.ts'
import type { FameGain } from './fame.ts'
import type { Hunt } from './hunt.ts'
import type { MadeView } from './made.ts'
import { openedBefore } from './quests.ts'
import { elements, jobs, noPoints, races, recommendSkills, recommendStats, SHOP_OPEN, type Points, type SkillName, type Stats } from './rules.ts'
import type { Entry } from './sampleSession.ts'

export type Scenario = {
  id: string
  title: string
  intro: string
  /** 난이도 별 1~3개 */
  stars: number
  /** 엔딩의 수 */
  endings: number
  /** 그 가운데 배드 엔딩의 수. 하나라도 보기 전까지는 한 칸으로 묶어 보여 준다. */
  badEndings?: number
  /** 파티 시나리오면 캐릭터의 수. getPartyScenarios에서만 온다. */
  players?: { min: number; max: number }
  /** 다른 시나리오의 엔딩을 보거나 인지도 레벨이 되어야 열리면 그 조건. 둘 다 있으면 둘 다 채워야 한다. 잠겼는지는 lockOf로 본다. */
  needs?: { scenarioId?: string; ending?: string; renown?: number; text: string } | null
}

/** 이 캐릭터에게 잠겨 있으면 보여 줄 글, 열려 있으면 null. 조건은 서버의 isOpened와 같다. */
export function lockOf(scenario: Scenario, character: Character | null | undefined): string | null {
  const { needs } = scenario
  if (!needs) return null
  if (needs.renown && (character?.renown?.level ?? 1) < needs.renown) return needs.text
  if (!needs.scenarioId) return null
  if (character?.endings[needs.scenarioId]?.some(({ id, kind }) => (needs.ending ? id === needs.ending : kind !== '배드'))) return null
  return needs.text
}

/** 답을 기다리는 물음. 버튼 두 개(yes, no)를 보인다. */
export type Pending = { kind: '강행' | '엔딩' | '되묻기'; text: string; yes: string; no: string }

export type Combat = {
  /** 1부터. 한 번 고르면 라운드가 끝까지 처리된다. */
  round: number
  /** 적을 세는 말. 마리, 명 */
  unit?: string
  /** 살아 있는 적 */
  enemies: { id: string; name: string; hp: number; hpMax: number }[]
  /** damage는 1d6+2 같은 글 */
  /** label이 있으면 기능 이름 앞에 보인다. 맨주먹으로 싸울 때 ‘맨주먹’ */
  attacks: { skill: SkillName; label?: string; value: number; damage: string }[]
  ability: { name: string; effect: string; ready: boolean }
  /** 이번 전투에서 피해 주사위를 두 번 굴릴 수 있는 남은 횟수. 맞힌 뒤에 pending으로 묻는다. */
  twice?: number
  /** 알아낸 약점. 모르면 null */
  weak: SkillName[] | null
  /** 싸우지 않고 재울 수 있을 때. 네 번 성공하면 끝나고, 세 번 실패하면 싸움이 된다. 싸우기 시작하면 없다. */
  lull?: { ok: number; need: number; fails: number; max: number } | null
}

export type Over = {
  /** best는 진엔딩인지 */
  ending: { id: string; name: string; kind: EndingKind; best?: boolean }
  /** 이 캐릭터가 처음 본 엔딩인지. 아니면 경험치가 0이다. */
  isNew: boolean
  exp: number
  /** 쓰러져서 잃은 경험치 */
  loss: number
  /** 대성공이 나와 1 오르는 기능 */
  grown: SkillName[]
  /** 함께 하기의 임시 결과에는 없다. */
  gold?: { start: number; left: number }
  /** loss는 골드를 많이 써서 깎인 양, gain은 이 결과로 오른 양. rewards는 다시 오르지 않게 캐릭터에 적는 값(reward는 예전 서버의 것) */
  wealth?: { before: number; after: number; gain: number; loss: number; rewards?: string[]; reward?: string | null }
  /** 바뀐 평판. change가 0이면 그대로다. */
  reputation?: { before: number; after: number; change: number; rewards: string[] }
  /** 이 시나리오의 엔딩 이름. 아직 못 본 것은 null */
  endings: (string | null)[]
  /** endings 가운데 배드 엔딩의 수 */
  badEndings?: number
  /** 이번 판에서 찾은 보물 */
  treasures?: Treasure[]
  /** 끝난 뒤에 알려 주는 GM의 비밀 주사위. what은 무엇을 굴렸는지, result는 성공 단계 */
  secrets?: { what: string; text: string; result: string }[]
  /** 활약의 까닭. 하나에 경험치 1점이고 exp에 이미 들어 있다. */
  feats?: string[]
  /** 이번 판에서 써 본 룰. 캐릭터에 적어 두고, 써 본 룰은 다시 권하지 않는다. */
  tried?: string[]
  /** 이 캐릭터가 아는 인물 이름 */
  names?: string[]
  /** 호감도. gains는 이번 판에서 오른 인물(이름을 아는 인물만), list는 이름을 아는 인물 모두, box는 캐릭터에 그대로 적어 둘 글자 */
  bonds?: { box: string; list: Bond[]; gains: BondGain[] }
  /** 인지도와 이번 판에서 오른 양 */
  renown?: FameGain
  /** 가진 무기를 다시 강화할 수 있게 되는지 */
  forge?: boolean
  /** 이번에 처음으로 스킬 만들기가 열렸을 때만 온다. 전에는 화면 어디에도 알리지 않는다. */
  skillMaking?: boolean
}

export type Treasure = { name: string; place: string }

/** 판정에 쓰는 기능이나 능력치와 그 값 */
export type Check = { name: SkillName | keyof Stats; value: number }

/** 받은 핸드아웃. kind가 'npc'면 만난 인물의 카드이고 title은 말풍선의 이름과 같다. how는 얻은 방법, back은 뒷면(받은 사람에게만 온다), flipped는 뒤집어서 모두에게 보였는지. 파티에서 owner는 동료의 카드면 그 이름, hidden은 뒷면이 있지만 나는 볼 수 없다는 뜻이다. */
export type Card = { id: string; kind?: 'npc'; title: string; text: string; how: string; evidence?: boolean; back?: string; flipped?: boolean; owner?: string; hidden?: boolean }

/** 산 물건. 모험이 끝나면 없어진다. */
export type Item = {
  id: string
  name: string
  count: number
  text: string
  /** 가방에서 바로 쓸 수 있는 것이면 버튼의 말: 먹기, 감기, 마시기 */
  use?: string
  /** 지금은 못 쓰는 까닭. 쓸 수 있으면 없다. */
  blocked?: string
}

export type PartyMember = {
  id: string
  characterId: string
  name: string
  race: string
  job: string
  hp: number
  hpMax: number
  mind: number
  mindMax: number
  energy: number
  energyMax: number
  /** 쓰러져서 행동할 수 없다. 말과 카드 뒤집기는 된다. */
  down: boolean
  /** 이번 바퀴나 라운드에 이미 움직였다. */
  acted: boolean
  /** 끝난 뒤 이 캐릭터의 결과. 캐릭터마다 다르다. */
  over: Over | null
}

/** 함께 하기. PlayState의 나머지 칸은 모두 지금 조종하는 캐릭터(now)의 것이다. */
export type Party = {
  /** 한 사람이 번갈아 조종할 때는 지금 조종하는 캐릭터. 방에서는 지금 차례인 캐릭터이고, 나머지 칸은 내 캐릭터(mine)의 것이다. */
  now: string
  /** 방에서만. 이 기기의 주인이 맡은 캐릭터 */
  mine?: string
  /** 방에서만. 한 사람씩 움직이는 중인데 내 차례가 아니다. 말과 카드 뒤집기만 된다. */
  wait?: boolean
  /** 한 사람이 한 번씩 움직이는 중 */
  lap: boolean
  members: PartyMember[]
  /** 지금 할 수 있는 파티 행동과 그 상대 */
  can: { help: string[]; guard: string[]; raise: string[]; raiseSkills: Check[]; pass: boolean }
  /** 아직 안 쓴 종족 카드. 쓰면 actions의 gift가 true인 행동을 굴리지 않고 해낸다. */
  gift: { title: string } | null
}

/** plan은 찾은 계획서 조각, cart는 마차가 떠나기까지 남은 라운드(stopped면 떠나지 못한다), hired는 고용한 동료의 이름, spot은 다음 ‘눈에 띔’ 주사위의 면 수 */
export type Ledger = {
  spot?: number
  plan?: { found: number; of: number }
  cart?: { left: number; stopped?: boolean }
  hired?: string
}

export type PlayState = {
  turnNo: number
  title: string
  place: { id: string; name: string; region: string }
  /** 지금 갈 수 있는 다른 장소 */
  places: { id: string; name: string }[]
  /** 위협을 쓰지 않는 시나리오면 null */
  threat: { value: number; max: number } | null
  /** 혼자 하는 판이면 null */
  party?: Party | null
  /** 책 2권의 사냥대회에서만 온다. */
  hunt?: Hunt
  /** 이 캐릭터가 합쳐서 만든 것. 없으면 오지 않는다. why는 지금 못 쓰는 까닭 */
  made?: (MadeView & { why?: string })[]
  /** ‘장부의 뒷장’에서만 온다. */
  ledger?: Ledger
  hp: number
  hpMax: number
  mind: number
  mindMax: number
  energy: number
  energyMax: number
  weapon: string
  /** 든 무기의 강화 단계 0~5 */
  weaponStep?: number
  /** 지금 있는 곳의 가게. 살 수 없는 곳이면 null */
  shop?: Shop | null
  gold: number
  startGold: number
  /** 상처약을 갖고 있는지 */
  potion: boolean
  stats: Stats
  skills: Points
  /** price가 있으면 골드가 든다. checks가 비면 판정 없이 일어난다. failed면 남은 방법이 없다. */
  actions: { id: string; label: string; /** 추천 카드에 보일 글. 없으면 label */ line?: string; price?: number; checks: Check[]; failed: boolean; gift?: boolean; /** 하면 이야기가 끝난다. 추천에서는 뒤에 보인다. */ ends?: boolean }[]
  /** 가방. 산 물건만 있고 handouts에는 넣지 않는다. 없으면 빈 배열 */
  items?: Item[]
  handouts: Card[]
  /** 찾은 보물 */
  treasures?: Treasure[]
  /** 지켜야 할 것(짐칸). front면 지금 앞에 서 있다. */
  /** 함께 다니는 동료. out이면 이번 싸움에서 잠깐 빠져 있다. */
  ally?: { name: string; hp: number; hpMax: number; out: boolean } | null
  guard?: { name: string; hp: number; hpMax: number; front: boolean } | null
  /** 지금 증거 카드를 내밀 수 있으면. cards는 안 내민 핸드아웃 id, shown은 이미 댄 수. shown과 고른 수를 더해 need 이상이거나 싸우는 중이면 기능을 고르지 않는다. */
  evidence?: { to: string; cards: string[]; shown: number; need: number; skills: Check[] } | null
  pending: Pending | null
  combat: Combat | null
  can: { focus: boolean; recall: boolean; insight: boolean; rest: boolean; potion: boolean }
  over: Over | null
}

export type PlayAnswer = {
  playId: string
  state: PlayState
  /** 마지막 글의 번호. 다음 요청에 함께 보내면 그 뒤의 글만 온다. */
  seq: number
  entries: Omit<Entry, 'id'>[]
}

/** 이 캐릭터가 본 엔딩. { 시나리오 id: [엔딩 id] } */
const seenBy = (character: Character) =>
  Object.fromEntries(Object.entries(character.endings).map(([id, list]) => [id, list.map((one) => one.id)]))

/** 이 캐릭터가 열어 둔 시나리오만 온다. 임시: 캐릭터를 넘기지 않으면 모두 온다. */
export function getScenarios(character?: Character) {
  return callApi<Scenario[]>('getScenarios', character && { seen: seenBy(character), renown: character.renown, opened: openedBefore(character.id) })
}

/** 임시: 로그인을 붙이면 characterId만 보낸다. 합계는 보내지 않고 서버가 다시 계산한다. */
export function sentOf(scenarioId: string, character: Character) {
  const { name, race, job, elements, addedStats, addedSkills, bonus, raised, hpUps, mindUps, fist, exp, wealth, weapons, rewards, reputation, tried, names, bondBox, renown, forge, skillMaking, made } = character
  return {
    name, race, job, elements, addedStats, addedSkills, bonus, raised, hpUps, mindUps, fist, exp, wealth, rewards, reputation, tried, names, bondBox, renown, forge, skillMaking, made,
    seen: seenBy(character),
    opened: openedBefore(character.id),
    // 임시: 무기를 살 수 있게 되기 전에는 산 무기를 검사하지 않는다.
    weapons: SHOP_OPEN ? weapons : undefined,
    endings: (character.endings[scenarioId] ?? []).map(({ id }) => id),
  }
}

export function startPlay(scenarioId: string, weapon: string, character: Character) {
  return callApi<PlayAnswer>('startPlay', { scenarioId, weapon, character: sentOf(scenarioId, character), session: loadSession() ?? undefined })
}

// ── 혼자서 여러 캐릭터로 함께 하기. 개발 서버(PC)에서만 되고 배포한 서버는 거절한다. ──

export function getPartyScenarios() {
  return callApi<Scenario[]>('getPartyScenarios', { session: loadSession() ?? undefined })
}

/** 고른 순서가 파티의 순서다. 이름이 같으면 서버가 뒤에 번호를 붙인다. */
export function startParty(scenarioId: string, members: { character: Character; weapon: string }[]) {
  return callApi<PlayAnswer>('startParty', {
    session: loadSession() ?? undefined,
    scenarioId,
    members: members.map(({ character, weapon }) => ({ character: { ...sentOf(scenarioId, character), id: character.id }, weapon })),
  })
}

/** 캐릭터가 모자랄 때 함께 하는 연습용 동료. id는 늘 같고, 저장하지 않으며 결과도 적지 않는다. */
export function practiceMates(): Character[] {
  return [['보른', '인간', '전사'], ['세라핀', '엘프', '성직자'], ['미르', '마족', '도적']].map(([name, raceName, jobName], i) => {
    const race = races.find((one) => one.name === raceName)!
    const job = jobs.find((one) => one.name === jobName)!
    return {
      ...fresh, bonus: noPoints, raised: noPoints, id: `mate-${i + 1}`, name, looks: '', race: race.name, job: job.name, elements: [...elements],
      addedStats: recommendStats(race, job), addedSkills: recommendSkills(job, elements),
    }
  })
}

export function getPlay(playId: string) {
  return callApi<PlayAnswer>('getPlay', { playId })
}

/** 포기하면 깎일 재력(loss)과 평판(fame, 0이나 음수). 파티면 members에 캐릭터마다 따로 온다. */
export type QuitCost = { loss: number; fame: number; renown?: FameGain; members?: { characterId: string; loss: number; fame: number; renown?: FameGain }[] }

/** 판을 못 찾거나 연결하지 못하면 깎이지 않는 것으로 본다. */
export async function quitPlay(playId: string | undefined): Promise<QuitCost> {
  const none: QuitCost = { loss: 0, fame: 0 }
  if (!playId) return none
  return callApi<Partial<QuitCost>>('quitPlay', { playId }).then((cost) => ({ ...none, ...cost }), () => none)
}

export type Move =
  | { type: '대사'; freeText: string }
  /** 가방의 물건을 쓴다. 상처약(potion)도 이것으로 온다. */
  | { type: '쓰기'; targetId: string }
  /** 구매 창에서 고른 물건. 값은 서버가 다시 본다. */
  | { type: '사기'; targetId: string }
  /** 맞는 기능이 없으면 능력치도 고를 수 있다. focus는 집중(기력 1) */
  | { type: '선언'; freeText: string; skill: string; focus: boolean; front?: boolean; gift?: boolean; made?: string }
  /** made는 state.made의 kind. 기력 1을 쓰고, 집중이나 직업 능력과 함께 보내지 못한다. */
  | { type: '행동'; targetId: string; skill: string; focus: boolean; front?: boolean; gift?: boolean; made?: string }
  /** 증거 카드 내밀기. 판정이 없으면 skill은 빈칸 */
  | { type: '내밀기'; cards: string[]; skill: string; focus: boolean }
  /** 뒷면이 있는 핸드아웃을 뒤집어 모두에게 보인다. 되돌릴 수 없다. */
  | { type: '뒤집기'; targetId: string }
  | { type: '이동'; targetId: string }
  /** 사냥대회에서 발자국 고르기 */
  | { type: '발자국'; targetId: string }
  | { type: '공격'; targetId: string; skill: string; ability: boolean; front?: boolean; made?: string }
  | { type: '확인'; yes: boolean }
  /** 함께 하기: 조종하는 캐릭터 바꾸기(차례를 쓰지 않는다), 이번 라운드의 공격을 대신 받기 */
  | { type: '바꾸기' | '지키기'; targetId: string }
  | { type: '돕기'; targetId: string; freeText?: string }
  | { type: '일으키기'; targetId: string; skill?: string }
  | { type: '넘기기' }
  | { type: '떠올리기' | '번뜩임' | '쉬기' | '상처약' }

/** accepted가 false면 GM이 되돌린 것이라 쓴 글을 남겨 둔다. */
export function act({ playId, state, seq }: PlayAnswer, move: Move) {
  return callApi<PlayAnswer & { accepted: boolean }>('act', { ...move, playId, turnNo: state.turnNo, sinceSeq: seq })
}
