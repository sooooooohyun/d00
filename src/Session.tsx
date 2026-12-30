import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { flushSync } from 'react-dom'
import { ApiError } from './api.ts'
import type { Character, Play } from './characters.ts'
import { diceOf, loadDiceSettings, prefersStill, saveDiceSettings, unlockSoundOnTouch, wakeSound, type Dice, type DiceSettings } from './diceFeel.ts'
import DiceRoll from './DiceRoll.tsx'
import FlipCard from './FlipCard.tsx'
import Face from './Face.tsx'
import HandoutText from './HandoutText.tsx'
import { followTrack, huntOf } from './hunt.ts'
import { HuntBar, TrackPicker } from './HuntPanels.tsx'
import { LedgerBar } from './LedgerPanels.tsx'
import { MadeBar } from './MadePanels.tsx'
import Icon from './Icon.tsx'
import NpcFace from './NpcFace.tsx'
import { act, getPlay, type Move, type PlayAnswer, type PlayState } from './play.ts'
import { chatRoom, getRoom, isSame, roomAct, type RoomMember } from './room.ts'
import type { Ending } from './playResult.ts'
import { MIND_COST, skills, stats, totalsOf, type Built, type SkillName } from './rules.ts'
import * as sample from './sampleSession.ts'
import type { Entry, Handout, Member } from './sampleSession.ts'
import Bag from './Bag.tsx'
import Shop from './Shop.tsx'
import Report from './Report.tsx'
import { loadSession } from './account.ts'
import { setReportConsent } from './gemini.ts'
import { agreeReport, canReport, reportAgreed, reportOdd } from './report.ts'
import { buyMove, shopOf } from './shop.ts'
import { PartyStrip, PartyTools } from './PartyPanels.tsx'
import { isResting } from './practice.ts'
import { ActionPanel, CombatPanel, LullBar, PendingPanel } from './SoloPanels.tsx'
import { loadSuggesting, saveSuggesting, suggestionsOf } from './suggestions.ts'
import { judge, rollD100 } from './tempDice.ts'
import ThemeButton from './ThemeButton.tsx'
import './session.css'

type Tab = 'rp' | 'chat' | 'handout'

/** 핸드아웃을 나눠 놓는 쪽. 인물은 만난 NPC의 카드다. */
const shelfNames = ['내 것', '동료 것', '인물'] as const
type Shelf = (typeof shelfNames)[number]

function shelfOf({ npc, mine }: Handout): Shelf {
  return npc ? '인물' : mine ? '내 것' : '동료 것'
}

/** 지금 굴리는 주사위. asking이면 ‘굴리기’를 누르기를 기다린다. */
type Rolling = { asking: boolean; speaker: string; skill: string; secret?: boolean; quick?: boolean; dice: Dice; /** 함께 구르는 주사위 */ also?: { skill: string; dice: Dice } }

type SessionProps = {
  character: Character
  play: Play
  /** 혼자서 여럿을 조종하는 파티면 그 캐릭터들. 파티 순서대로 */
  crew?: Character[]
  /** 새 판을 시작한다. */
  onStart: () => Promise<PlayAnswer>
  onPlayId: (playId: string) => void
  onBack: () => void
  /** 이 화면 위에 룰북을 겹쳐 연다. */
  onRulebook: () => void
  onEnd: (ending: Ending) => void
  /** 여러 기기가 모인 방의 판이면 그 방. 판은 서버가 방 코드로 건네 주고, 내 캐릭터만 움직일 수 있다. */
  room?: { code: string; onLeave: () => void }
}

/** 방의 판에서 새 소식을 물어보는 간격. 내 차례를 기다리는 동안에는 자주, 내가 움직일 차례에는 드물게 */
const ROOM_POLL = { waiting: 3000, turns: 10000, free: 4000, hidden: 20000 }

export default function Session({ character: owner, play, crew, onStart, onPlayId, onBack, onRulebook, onEnd, room }: SessionProps) {
  const solo = play.mode === 'solo'
  // 임시: 혼자 할 때와 혼자서 여럿을 조종할 때만 서버를 쓴다. 친구와 하는 파티는 아직 예시 데이터이고 주사위도 화면에서 굴린다.
  const live = solo || crew !== undefined || room !== undefined
  const [server, setServer] = useState<PlayAnswer | null>(null)
  /** 보낸 말을 서버 답이 오기 전에 먼저 보여 주는 한 줄. 답이 오면 서버의 기록으로 바뀐다. */
  const [preview, setPreview] = useState<Omit<Entry, 'id'> | null>(null)
  const [reporting, setReporting] = useState<Entry | null>(null)
  const [reported, setReported] = useState<number[]>([])
  const [reportDone, setReportDone] = useState(false)
  const crewState = server?.state.party ?? null
  // 지금 조종하는 캐릭터. 파티에서는 서버가 정한 차례를 따른다.
  // 방에서는 서버가 내 자리(mine)에서 본 판을 보내므로, 내 것으로 보이는 것은 모두 mine의 것이다. now는 차례인 사람이다.
  const nowMember = crewState?.members.find(({ id }) => id === (crewState.mine ?? crewState.now))
  const character = crew?.find(({ id }) => id === nowMember?.characterId) ?? crew?.[0] ?? owner
  // 이름이 같은 캐릭터가 있으면 서버가 번호를 붙인다.
  const myName = nowMember?.name ?? character.name
  const totals = totalsOf(character)
  /** 내가 조종하는 캐릭터의 이름들 */
  const myNames = room ? [myName] : crew ? (crewState?.members ?? crew).map(({ name }) => name) : [character.name]
  const [waiting, setWaiting] = useState(live)
  const [tab, setTab] = useState<Tab>('rp')
  const [entries, setEntries] = useState(() => (live ? [] : sample.entriesOf(character)))
  const [chats, setChats] = useState<typeof sample.firstChats>(() => (room ? [] : sample.firstChats))
  /** 방에 있는 사람들. 방장인지와 자리를 비웠는지를 본다. */
  const [people, setPeople] = useState<RoomMember[]>([])
  /** 마지막으로 받은 방의 번호. 달라진 것이 없으면 가볍게 답이 온다. */
  const roomVer = useRef<number | undefined>(undefined)
  /** 내가 보낸 요청이 있으면 그 전에 시작한 물음의 답은 버린다. */
  const epoch = useRef(0)
  const [sampleHandouts, setHandouts] = useState(() => (live ? [] : sample.handoutsOf(character)))
  const [seen, setSeen] = useState({ rp: entries.length, chat: 0 })

  const [mode, setMode] = useState<'대사' | '행동'>('대사')
  const [text, setText] = useState('')
  // 혼자 할 때는 기능을 고르지 않아도 된다. 글에 적거나, 안 적으면 GM이 되묻는다.
  const [skill, setSkill] = useState(() => (live ? '' : bestSkill(totals)))
  // 대성공이 나온 기능. 한 판에 기능마다 한 번이고, 판이 끝난 뒤에만 1 오른다. 도중에는 기능치가 바뀌지 않는다.
  const [grown, setGrown] = useState<SkillName[]>([])
  const [secret, setSecret] = useState(false)
  // 집중: 이성치를 쓰고 유리하게 굴린다.
  const [focus, setFocus] = useState(false)
  /** 고른 만든 스킬(state.made의 kind). 비면 쓰지 않는다. */
  const [madeKind, setMadeKind] = useState('')
  // 종족 카드: 한 판에 한 번 굴리지 않고 해낸다.
  const [giftOn, setGiftOn] = useState(false)
  const [ending, setEnding] = useState(false)
  const [chatText, setChatText] = useState('')
  // 추천을 켜 두었는지. 전투에서는 공격 버튼을 가리므로 따로 두고, 한 번 고르면 닫는다.
  const [suggesting, setSuggesting] = useState(loadSuggesting)
  const [suggestingInCombat, setSuggestingInCombat] = useState(false)
  // 추천을 펼쳤을 때 본 것. 새것이 있으면 점을 보인다.
  const [seenActions, setSeenActions] = useState<string[]>([])
  // 추천으로 한 행동. 추천에서 안 해 본 것을 먼저 보이는 데 쓴다.
  const [doneActions, setDoneActions] = useState<string[]>([])
  // 지킬 것이 있는 전투에서 고른 자리. 고르기 전에는 서버가 준 값이다.
  const [pickedFront, setPickedFront] = useState<boolean | null>(null)

  // 핸드아웃 탭을 떠나거나 카드를 누르면 본 것으로 한다.
  const [readHandouts, setReadHandouts] = useState<string[]>([])
  // 핸드아웃 탭에서 펼친 쪽
  const [shelf, setShelf] = useState<Shelf>('내 것')
  // 채팅의 알림을 눌러 찾아갈 핸드아웃
  const [target, setTarget] = useState<{ id: string } | null>(null)
  const handoutBox = useRef<HTMLDivElement>(null)

  const [diceSettings, setDiceSettings] = useState(loadDiceSettings)
  const [showSettings, setShowSettings] = useState(false)
  const [rolling, setRolling] = useState<Rolling | null>(null)
  // 누르기를 기다리는 주사위를 굴린다.
  const startRoll = useRef(() => {})
  // 주사위가 다 구르면 부른다.
  const finishRoll = useRef(() => {})
  // 새 글을 차례로 보여 주는 중인지, 읽을 시간을 두고 쉬는 중인지
  const [showing, setShowing] = useState(false)
  const [paused, setPaused] = useState(false)
  const skipPause = useRef(() => {})
  // 글을 보여 주는 도중에 바꾼 설정도 다음 주사위부터 따른다.
  const latestSettings = useRef(diceSettings)

  // 혼자 할 때는 숨길 사람이 없다.
  const secretOn = !live && mode === '행동' && secret

  const state = server?.state ?? null
  const handouts = live ? (state?.handouts ?? []).map((handout) => toCard(handout, myName)) : sampleHandouts
  const madeList = state?.made ?? []
  // 고른 스킬이 없어졌거나 지금 못 쓰면 고른 것을 푼다.
  const madePicked = madeList.some(({ kind, why }) => kind === madeKind && !why) ? madeKind : ''
  const canFocus = (state?.can.focus ?? false) && madePicked === ''
  const fighting = Boolean(state?.combat)
  const hunt = huntOf(state)
  const shop = shopOf(state)
  const [shopOpen, setShopOpen] = useState(false)
  const tracks = hunt?.tracks ?? []
  const showActions = fighting ? suggestingInCombat : suggesting
  const front = pickedFront ?? state?.guard?.front ?? true
  // 싸울 때는 종족 카드로 할 수 있는 행동이 있을 때만 쓴다.
  const canGift = Boolean(crewState?.gift) && (!fighting || Boolean(state?.actions.some(({ gift }) => gift)))
  const gift = giftOn && canGift
  const suggested = live
    ? state ? [...suggestionsOf(state, doneActions, gift).actions.map(({ id }) => id), ...(state.evidence?.cards ?? [])] : []
    : sample.actions.map(({ label }) => label)

  const isOnShelf = (handout: Handout) => shelfOf(handout) === shelf
  const shelves = shelfNames.filter((name) => name === '내 것' || handouts.some((handout) => shelfOf(handout) === name))
  const counts = { rp: entries.length, chat: chats.length }

  function openTab(next: Tab) {
    // 떠나는 탭과 여는 탭 모두 지금까지 온 글은 본 것으로 한다.
    setSeen({ rp: tab === 'rp' || next === 'rp' ? counts.rp : seen.rp, chat: tab === 'chat' || next === 'chat' ? counts.chat : seen.chat })
    if (tab === 'handout' && next !== 'handout') readShelf()
    setTab(next)
  }

  function readShelf() {
    setReadHandouts([...readHandouts, ...handouts.filter(isOnShelf).map((h) => h.id)])
  }

  function openShelf(next: Shelf) {
    readShelf()
    setShelf(next)
  }

  function goToHandout(id: string) {
    openTab('handout')
    const found = handouts.find((handout) => handout.id === id)
    if (found) setShelf(shelfOf(found))
    setTarget({ id })
  }

  // 탭이 열린 뒤에 그 카드로 내려가고 잠깐 강조한다.
  useEffect(() => {
    const box = handoutBox.current
    const card = target && box?.querySelector<HTMLElement>(`[data-id="${CSS.escape(target.id)}"]`)
    if (!box || !card) return
    box.scrollTop += card.getBoundingClientRect().top - box.getBoundingClientRect().top - 16
    card.focus({ preventScroll: true })
    card.animate(
      [{ boxShadow: '0 0 0 3px var(--color-accent)' }, { boxShadow: '0 0 0 3px var(--color-accent)', offset: 0.6 }, { boxShadow: '0 0 0 3px transparent' }],
      1800,
    )
  }, [target])

  function addEntries(...added: Omit<Entry, 'id'>[]) {
    setEntries((old) => [...old, ...added.map((entry, i) => ({ ...entry, id: old.length + i + 1 }))])
  }

  useEffect(unlockSoundOnTouch, [])

  function changeDiceSettings(next: DiceSettings) {
    if (next.sound) wakeSound()
    latestSettings.current = next
    setDiceSettings(next)
    saveDiceSettings(next)
    if (next.auto) startRoll.current()
  }

  const moves = diceSettings.motion && !prefersStill()

  /** 읽을 시간을 준다. 화면을 누르면 바로 끝난다. */
  function pause(ms: number) {
    return new Promise<void>((resolve) => {
      const end = () => {
        clearTimeout(timer)
        skipPause.current = () => {}
        setPaused(false)
        resolve()
      }
      const timer = setTimeout(end, ms)
      skipPause.current = end
      setPaused(true)
    })
  }

  /**
   * 주사위를 굴리고 멈출 때까지 기다린다. 내 주사위는 자동이 아니면 누를 때까지 기다린다.
   * 공격 버튼은 이미 굴리겠다고 누른 것이라 그 기능(attackSkill)의 주사위는 바로 굴린다.
   */
  async function rollDice(entry: Omit<Entry, 'id'>, dice: Dice, attackSkill?: string, also?: Rolling['also']) {
    const { speaker = 'GM', secret: hidden, combat: quick } = entry
    const skillText = skillOf(entry)
    const next: Rolling = { asking: true, speaker, skill: skillText, secret: hidden, quick, dice, also }
    const pressed = attackSkill !== undefined && (skillText === '' || skillText === '피해' || skillText.startsWith(`${attackSkill} `))
    if (myNames.includes(entry.speaker ?? '') && !pressed && !latestSettings.current.auto) {
      await new Promise<void>((resolve) => {
        startRoll.current = resolve
        setRolling(next)
      })
      startRoll.current = () => {}
    }
    if (latestSettings.current.motion && !prefersStill()) {
      await new Promise<void>((resolve) => {
        finishRoll.current = resolve
        setRolling({ ...next, asking: false })
      })
    }
    setRolling(null)
  }

  /** 새 글을 하나씩 올린다. 주사위는 다 구른 뒤에 결과를 올리고, 글마다 읽을 시간을 둔다. */
  async function showEntries(added: Omit<Entry, 'id'>[], attackSkill?: string, received: PlayState['handouts'] = []) {
    setShowing(true)
    for (const [i, entry] of added.entries()) {
      const dice = entry.kind === '주사위' ? diceOf(entry) : null
      const next = added[i + 1]
      const second = entry.pair && next ? diceOf(next) : null
      // 함께 구르는 주사위의 둘째는 이미 굴렸다.
      if (dice && !added[i - 1]?.pair) await rollDice(entry, dice, attackSkill, second && next ? { skill: skillOf(next), dice: second } : undefined)
      addEntries(entry)
      if (entry.pair) continue
      // 받았다는 글이 나올 때 핸드아웃도 함께 넣는다. 그래야 글을 눌러 바로 볼 수 있다.
      const got = received.find(({ id }) => id === entry.handoutId)
      // 이어서 뒤집힐 카드면 그 글이 나올 때까지 뒷면이 있는 것을 알리지 않는다.
      const flipsLater = got && added.slice(i + 1).some(({ flip, handoutId }) => flip && handoutId === got.id)
      const fresh = flipsLater ? { ...got, back: undefined, flipped: undefined, turned: undefined } : got
      if (fresh) {
        setServer((old) => old && withHandout(old, fresh))
        // 가진 카드에 새로 적힌 것이 있으면 다시 안 본 것이 된다.
        setReadHandouts((old) => old.filter((id) => id !== fresh.id))
        // 핸드아웃이 옆에 늘 보이는 넓은 화면에서는 받는 순간 그 칸으로 내려가 잠깐 강조한다. 좁은 화면은 탭을 바꾸면 글을 가리므로 글 속 버튼과 점으로 알린다.
        if (matchMedia('(min-width: 1024px)').matches) {
          setShelf(shelfOf(toCard(fresh, myName)))
          setTarget({ id: fresh.id })
        }
      }
      // 가방에 넣었다는 글이 나올 때 가방의 수도 함께 바꾼다.
      const { items, itemsOf } = entry
      if (items) setServer((old) => (old && (old.state.party?.mine ?? old.state.party?.now) === itemsOf ? { ...old, state: { ...old.state, items } } : old))
      if (i < added.length - 1) await pause(readingTime(entry))
    }
    setShowing(false)
  }

  /** 하던 판을 불러오고, 없으면 새로 시작한다. */
  async function openPlay(isCurrent: () => boolean) {
    try {
      let answer = room ? null : play.playId ? await getPlay(play.playId).catch(ifLost) : null
      if (!isCurrent()) return
      const lost = !room && Boolean(play.playId) && !answer
      answer ??= await onStart()
      if (!isCurrent()) return
      setServer(answer)
      if (room) {
        // 방의 판은 시작할 때 모두 처음부터 보고, 이어 할 때는 지난 글을 한꺼번에 본다.
        const view = await getRoom(room.code)
        if (!isSame(view)) { roomVer.current = view.ver; setPeople(view.members); setChats(view.chat.map(({ n, who, text }) => ({ id: n, nickname: who, text }))) }
      }
      if (play.playId && !lost) {
        // 이어 하는 판에서는 이미 받은 것에 새것 표시를 하지 않는다.
        const { handouts: received } = answer.state
        setReadHandouts(received.map(({ id }) => id))
        setSeen({ rp: answer.entries.length, chat: 0 })
      }
      setEntries([])
      if (lost) addEntries({ kind: '알림', text: '저장된 판을 찾지 못해 처음부터 다시 시작해요.' })
      onPlayId(answer.playId)
      // 하던 판은 지난 글을 한꺼번에, 새 판은 하나씩 보여 준다.
      if (play.playId && !lost) addEntries(...answer.entries)
      else await showEntries(answer.entries)
    } catch (error) {
      if (isCurrent()) addEntries(noticeOf(error))
    }
    setWaiting(false)
  }

  // 화면을 열 때 한 번만 부른다.
  useEffect(() => {
    if (!live) return
    let current = true
    // 답을 받은 뒤에만 상태를 바꾼다.
    // oxlint-disable-next-line react/set-state-in-effect
    void openPlay(() => current)
    return () => { current = false }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 방에서는 다른 사람이 한 일을 서버에 물어서 받는다. 내가 움직이는 중이거나 글이 나오는 중에는 묻지 않는다.
  const [pollTick, setPollTick] = useState(0)
  useEffect(() => {
    if (!room || !server || waiting || showing) return
    const sent = epoch.current, turns = Boolean(server.state.party?.lap || server.state.combat)
    const waits = Boolean(server.state.party?.wait)
    const delay = document.hidden ? ROOM_POLL.hidden : waits ? ROOM_POLL.waiting : turns ? ROOM_POLL.turns : ROOM_POLL.free
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const view = await getRoom(room.code, { ver: roomVer.current ?? -1, seq: server.seq })
          // 그 사이에 내가 움직였으면 이 답은 낡았다.
          if (epoch.current !== sent) return
          setPeople(view.members)
          if (isSame(view)) { setPollTick((n) => n + 1); return }
          roomVer.current = view.ver
          setChats(view.chat.map(({ n, who, text }) => ({ id: n, nickname: who, text })))
          if (view.play) {
            await showEntries(view.play.entries, undefined, view.play.state.handouts)
            setServer(view.play)
          }
          setPollTick((n) => n + 1)
        } catch (error) {
          // 방이 닫혔으면 알리고, 연결이 끊긴 것이면 조용히 다시 묻는다.
          if (error instanceof ApiError && ['NO_ROOM', 'NOT_IN_ROOM'].includes(error.code)) { addEntries(noticeOf(error)); return }
          setPollTick((n) => n + 1)
        }
      })()
    }, delay)
    return () => clearTimeout(timer)
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [room, server, waiting, showing, pollTick])

  /** 방이면 방의 요청으로, 아니면 판의 요청으로 행동한다. */
  async function doAct(answer: PlayAnswer, move: Move) {
    if (!room) return act(answer, move)
    const { view, answer: next } = await roomAct(room.code, answer, move)
    roomVer.current = view.ver
    setPeople(view.members)
    setChats(view.chat.map(({ n, who, text }) => ({ id: n, nickname: who, text })))
    return next
  }

  /** onAccepted는 GM이 받아 줬을 때만 부른다. 되돌리거나 연결하지 못하면 쓴 글이 남는다. */
  /** 처음에는 동의 창을 열고, 이미 동의했으면 바로 보낸다. 바로 보내기가 실패하면 까닭이 보이는 창을 연다. */
  async function pressReport(entry: Entry) {
    if (!server || entry.seq === undefined || !reportAgreed()) { setReporting(entry); return }
    const seq = entry.seq
    try {
      await reportOdd(server.playId, seq, '')
      setReported((old) => [...old, seq])
      setReportDone(true)
      setTimeout(() => setReportDone(false), 3000)
    } catch {
      setReporting(entry)
    }
  }

  async function send(move: Move, onAccepted?: () => void, sent?: Omit<Entry, 'id'>, onRefused?: () => void) {
    if (!server || waiting) return
    wakeSound()
    setWaiting(true)
    if (sent) setPreview(sent)
    try {
      const stands = server.state.guard && server.state.combat
      const placed = stands && (move.type === '공격' || move.type === '행동' || move.type === '선언') ? { ...move, front } : move
      // 만든 스킬을 골랐으면 선언, 행동, 공격에 함께 보낸다. 집중이나 직업 능력과는 함께 못 보낸다.
      const withMade = madePicked !== '' && (placed.type === '선언' || placed.type === '행동' || (placed.type === '공격' && !placed.ability))
      epoch.current++
      const answer = await doAct(server, withMade ? { ...placed, ...(placed.type !== '공격' && { focus: false }), made: madePicked } : placed)
      // 서버의 기록에 내 말이 있으면 그것으로 바꾸고, 없는데 받아 줬으면 먼저 보인 그대로 남긴다.
      setPreview(null)
      if (sent && answer.accepted && !answer.entries.some((one) => one.speaker === sent.speaker && (one.kind === '대사' || one.kind === '선언'))) addEntries(sent)
      if (answer.accepted) {
        onAccepted?.()
        if (withMade) setMadeKind('')
        setFocus(false)
        setGiftOn(false)
      } else onRefused?.()
      // 되돌려져도 닫는다. 열어 두면 공격 버튼이 계속 가려진다.
      setSuggestingInCombat(false)
      await showEntries(answer.entries, move.type === '공격' ? move.skill : undefined, answer.state.handouts)
      // 줄어든 생명과 위협은 주사위가 멈춘 뒤에 보인다.
      setServer(answer)
      if (!answer.state.combat || answer.state.party?.now !== crewState?.now) setPickedFront(null)
      // 가게에 들어가거나 값을 물었으면 글이 다 나온 뒤에 연다.
      if (shopOf(answer.state)?.open) setShopOpen(true)
    } catch (error) {
      setPreview(null)
      onRefused?.()
      addEntries(noticeOf(error))
    } finally {
      setWaiting(false)
    }
  }

  /** 구매 창에서 하나 산다. 창이 가리고 있으므로 글을 기다리지 않고 골드와 가방을 바로 바꾼다. 못 샀으면 까닭을 돌려준다. */
  async function buy(id: string): Promise<string | null> {
    if (!server || waiting) return '잠깐 뒤에 다시 눌러 주세요.'
    setWaiting(true)
    try {
      epoch.current++
      const answer = await doAct(server, buyMove(id))
      addEntries(...answer.entries)
      setServer(answer)
      return answer.accepted ? null : answer.entries.at(-1)?.text ?? '지금은 살 수 없어요.'
    } catch (error) {
      return noticeOf(error).text
    } finally {
      setWaiting(false)
    }
  }

  function declareLocally(what: string, withSkill: SkillName) {
    wakeSound()
    const speaker = character.name
    const declared = `${what} (${withSkill})`
    const value = totals.skills[withSkill]
    const roll = rollD100()
    const result = judge(value, roll)
    const grows = result === '대성공' && !grown.includes(withSkill)
    if (grows) setGrown([...grown, withSkill])
    const dice = {
      kind: '주사위' as const,
      speaker,
      text: `${withSkill} ${value}, 1d100 = ${roll}`,
      result,
      grown: grows ? withSkill : undefined,
    }
    // 비밀 주사위는 선언까지 한 칸에 숨긴다.
    if (secretOn) void showEntries([{ ...dice, secret: true, declared }])
    else void showEntries([{ kind: '선언', speaker, text: declared }, dice])
  }

  function pickAction(move: Move) {
    void send(move, () => {
      if (move.type === '행동') setDoneActions((old) => [...old, move.targetId])
    })
    setSeenActions([...seenActions, ...suggested])
  }

  function toggleActions() {
    setSeenActions([...seenActions, ...suggested])
    if (fighting) return setSuggestingInCombat(!suggestingInCombat)
    setSuggesting(!suggesting)
    saveSuggesting(!suggesting)
  }

  function sendRp(event: SubmitEvent) {
    event.preventDefault()
    const value = text.trim()
    if (!value) return
    if (live) {
      const move: Move = mode === '대사'
        ? { type: '대사', freeText: value }
        : { type: '선언', freeText: value, skill, focus: focus && canFocus, ...(gift && { gift }) }
      // 보내자마자 내 말을 먼저 띄우고 입력칸을 비운다. 못 보냈으면 글을 돌려 놓는다(그 사이 새로 쓴 글이 있으면 그대로 둔다).
      const speaker = nowMember?.name ?? character.name
      // 글 전체가 ( )나 *로 싸였으면 서버가 행동으로 들으므로 처음부터 행동 모양으로 띄운다.
      const wrapped = /^\s*(\([^]*\)|\*[^]*\*)\s*$/.test(value)
      const shown: Omit<Entry, 'id'> = mode === '대사' && !wrapped
        ? { kind: '대사', speaker, text: value }
        : { kind: '선언', speaker, text: skill ? `${value} (${skill})` : value }
      setText('')
      void send(move, () => {
        if (mode === '행동') setSkill('')
      }, shown, () => setText((now) => now || value))
      return
    }
    if (mode === '대사') addEntries({ kind: '대사', speaker: character.name, text: value })
    else if (skill) declareLocally(value, skill as SkillName)
    setText('')
  }

  function sendChat(event: SubmitEvent) {
    event.preventDefault()
    const value = chatText.trim()
    if (!value) return
    if (room) {
      setChatText('')
      chatRoom(room.code, value).then((view) => {
        roomVer.current = view.ver
        setChats(view.chat.map(({ n, who, text }) => ({ id: n, nickname: who, text })))
      }, (error: unknown) => { setChatText((now) => now || value); addEntries(noticeOf(error)) })
      return
    }
    setChats([...chats, { id: chats.length + 1, nickname: '나', text: value }])
    setChatText('')
  }

  function reveal(handout: Handout) {
    setHandouts(sampleHandouts.map((h) => (h.id === handout.id ? { ...h, revealed: true } : h)))
    addEntries({ kind: '알림', text: `${handout.owner}의 핸드아웃 ‘${handout.title}’ 비밀이 모두에게 공개됐다.` })
  }

  function revealDice(dice: Entry) {
    setEntries((old) => old.map((entry) => (entry.id === dice.id ? { ...entry, secret: false } : entry)))
    addEntries({ kind: '알림', text: `${dice.speaker}의 비밀 주사위 공개: ${dice.text}, ${dice.result}` })
  }

  function investigate(handout: Handout) {
    setMode('행동')
    setSkill('관찰')
    setText(`‘${handout.title}’의 비밀을 알아낸다`)
    openTab('rp')
  }

  /** 임시: 함께 하기는 서버가 없어 직접 고른 결과로 끝낸다. */
  function endSample(solved: boolean) {
    onEnd({
      over: {
        ending: { id: solved ? 'solved' : 'failed', name: solved ? '해결!' : '실패', kind: solved ? '해결' : '실패' },
        isNew: true,
        exp: solved ? 2 : 1,
        loss: 0,
        grown,
        endings: [],
      },
      // GM이 몰래 굴린 것은 speaker가 없다. 끝난 뒤에도 알리지 않는다.
      secrets: entries.filter((entry) => entry.secret && entry.speaker),
    })
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'rp', label: 'RP' },
    // 혼자 할 때는 잡담할 사람이 없다.
    ...(live && !room ? [] : [{ id: 'chat' as const, label: '잡담' }]),
    { id: 'handout', label: '핸드아웃' },
  ]

  const place = live ? state?.place.name : sample.status.place
  const threat = live ? state?.threat : { value: sample.status.threat, max: sample.status.threatMax }
  const party: Member[] = live
    ? [{ name: character.name, job: character.job, ...vitalsOf(totals, server), ready: false }]
    : sample.partyOf(character)
  const over = state?.over ?? null
  const busy = showing || live && (waiting || !server)
  // 방에서 내 차례가 아닌 동안에는 말만 할 수 있다.
  const waitsTurn = Boolean(room) && crewState !== null && crewState.mine !== crewState.now && Boolean(crewState.wait)
  const askedOther = Boolean(room) && Boolean(state?.pending) && crewState !== null && crewState.mine !== crewState.now
  const iAmHost = people.find(({ me }) => me)?.host ?? false
  const holder = people.find(({ seat }) => seat === crewState?.now)
  /** 차례인 사람이 자리를 비웠거나 나갔을 때, 또는 내가 방장일 때 차례를 넘길 수 있다. */
  const canPass = waitsTurn && !over && (iAmHost || Boolean(holder?.away || holder?.left))
  // GM이 물어보는 동안에는 대사만 할 수 있다.
  const cannotAct = busy || over !== null || Boolean(state?.pending) || waitsTurn
  const cannotSend = mode === '행동' ? cannotAct : live && busy
  // 말만 할 수 있는 동안에는 되돌려질 버튼을 보여 주지 않는다.
  const resting = crewState !== null && isResting(crewState)

  return (
    <main className="session" data-live={live} data-room={Boolean(room)} data-tab={tab}>
      <header className="session-top">
        {/* 임시: 함께 하기를 서버에 연결하면 지운다. */}
        {!live && <div className="sample-note">
          {ending ? (
            <>
              <button type="button" disabled={showing} onClick={() => endSample(true)}>해결로 끝내기</button>
              <button type="button" disabled={showing} onClick={() => endSample(false)}>실패로 끝내기</button>
              <button type="button" onClick={() => setEnding(false)}>취소</button>
            </>
          ) : (
            <>
              <span>임시 예시 화면이에요.</span>
              <button type="button" onClick={() => setEnding(true)}>임시: 판 끝내기</button>
            </>
          )}
        </div>}
        <div className="session-status">
          <button type="button" className="icon-button" aria-label="나가기" onClick={onBack}><Icon name="back" /></button>
          {/* 장소는 GM이 기억한다. 옮기는 것은 말이나 행동으로 하고, 여기에는 어디인지만 적는다. */}
          <strong>{play.title}{place && <small>{place}</small>}</strong>
          <button type="button" className="icon-button" aria-label="룰북 읽기" onClick={onRulebook}><span className="help-mark">?</span></button>
          {room && (
            <button type="button" className="top-chat" aria-pressed={tab === 'chat'} onClick={() => openTab(tab === 'chat' ? 'rp' : 'chat')}>
              잡담{tab !== 'chat' && counts.chat > seen.chat && <Dot />}
            </button>
          )}
          {room && (
            <button type="button" className="top-leave" onClick={() => { if (window.confirm('나가면 이 판을 포기하게 돼요. 방에서 나갈까요?')) room.onLeave() }}>나가기</button>
          )}
          <ThemeButton />
          <button
            type="button"
            className="icon-button"
            aria-label="주사위 설정"
            aria-expanded={showSettings}
            onClick={() => setShowSettings(!showSettings)}
          >
            <Icon name="die" />
          </button>
        </div>
        <div className="session-numbers">
          {threat && <Meter kind="threat" label="위협" value={threat.value} max={threat.max} />}
          {state && <span>골드 <strong>{state.gold}</strong></span>}
          {state && <span>무기 <strong>{state.weapon}{state.weaponStep ? ` +${state.weaponStep}` : ''}</strong></span>}
          {state && <Bag state={state} disabled={cannotAct} onMove={(move) => void send(move)} />}
        </div>
        {hunt && <HuntBar hunt={hunt} />}
        {state?.ledger && <LedgerBar ledger={state.ledger} />}
        {showSettings && (
          <div className="dice-settings">
            <button
              type="button"
              aria-pressed={diceSettings.motion}
              onClick={() => changeDiceSettings({ ...diceSettings, motion: !diceSettings.motion })}
            >
              움직임 {diceSettings.motion ? '켬' : '끔'}
            </button>
            <button
              type="button"
              aria-pressed={diceSettings.auto}
              onClick={() => changeDiceSettings({ ...diceSettings, auto: !diceSettings.auto })}
            >
              내 주사위 자동 {diceSettings.auto ? '켬' : '끔'}
            </button>
            <button
              type="button"
              aria-pressed={moves && diceSettings.sound}
              disabled={!moves}
              onClick={() => changeDiceSettings({ ...diceSettings, sound: !diceSettings.sound })}
            >
              소리 {moves && diceSettings.sound ? '켬' : '끔'}
            </button>
            <small>
              {!diceSettings.motion
                ? '결과만 바로 보여요.'
                : prefersStill() ? '기기의 ‘동작 줄이기’가 켜져 있어서 결과만 보여요.' : '구르는 주사위를 누르면 바로 결과가 나와요.'}
            </small>
          </div>
        )}
        {crewState && (
          <PartyStrip party={crewState} disabled={busy || over !== null || Boolean(state?.pending)} onSwitch={(targetId) => void send({ type: '바꾸기', targetId })} />
        )}
        {!crewState && <ul className="party">
          {party.map((member, i) => (
            <li key={i}>
              <span className="party-face">
                <Face name={member.name} job={member.job} />
                {member.ready && <span className="ready" role="img" aria-label="다 골랐음">✓</span>}
              </span>
              <div className="party-name">
                <strong>{member.name}</strong>
                <small>{member.job}</small>
              </div>
              <div className="party-meters">
                <Meter kind="hp" label="체력" value={member.hp} max={member.hpMax} />
                <Meter kind="mind" label="이성치" value={member.mind} max={member.mindMax} />
              </div>
            </li>
          ))}
        </ul>}
        {state?.guard && (
          <div className="guard">
            <Meter kind="guard" label={`${state.guard.name} 체력`} value={state.guard.hp} max={state.guard.hpMax} />
          </div>
        )}
        {state?.ally && (
          <div className="guard ally" data-out={state.ally.out}>
            <NpcFace name={state.ally.name} />
            {/* 빠져 있을 때는 줄어든 체력 대신 돌아온다는 것을 알린다. */}
            {state.ally.out
              ? <span>{state.ally.name} · 잠깐 물러남. 싸움 뒤에 돌아와요.</span>
              : <Meter kind="guard" label={`${state.ally.name} 체력`} value={state.ally.hp} max={state.ally.hpMax} />}
          </div>
        )}
        <nav className="tabs">
          {tabs.map(({ id, label }) => {
            const hasUnread = id !== tab && (id === 'handout' ? handouts.some((h) => !readHandouts.includes(h.id)) : counts[id] > seen[id])
            return (
              <button key={id} type="button" aria-pressed={id === tab} onClick={() => openTab(id)}>
                {label}
                {hasUnread && <Dot />}
              </button>
            )
          })}
        </nav>
      </header>

      <section className="panel panel-rp" data-open={tab === 'rp'} aria-label="RP">
        <Log
          count={entries.length * 4 + Number(rolling !== null) * 2 + Number(waiting) + Number(preview !== null) * 4}
          onTap={() => skipPause.current()}
        >
          {entries.map((entry) => (
            <RpEntry
              key={entry.id}
              entry={entry}
              mine={!entry.npc && myNames.includes(entry.speaker ?? '')}
              job={(crewState?.members ?? party).find((member) => member.name === entry.speaker)?.job}
              onReveal={() => revealDice(entry)}
              handoutId={handouts.find(({ id }) => id === entry.handoutId)?.id}
              onHandout={goToHandout}
              flipped={entry.flip ? handouts.find(({ id }) => id === entry.handoutId) : undefined}
              onReport={live && server && canReport(entry) ? () => void pressReport(entry) : undefined}
              reported={reported.includes(entry.seq ?? -1)}
            />
          ))}
          {preview && (
            <RpEntry
              key="preview"
              entry={{ ...preview, id: -1 }}
              mine
              job={(crewState?.members ?? party).find((member) => member.name === preview.speaker)?.job}
              onReveal={() => {}}
              onHandout={() => {}}
            />
          )}
          {rolling?.asking && (
            <RollAsk
              rolling={rolling}
              onRoll={() => {
                wakeSound()
                startRoll.current()
              }}
              onAuto={() => changeDiceSettings({ ...diceSettings, auto: true })}
            />
          )}
          {rolling && !rolling.asking && (
            <DiceRoll
              speaker={rolling.speaker}
              skill={rolling.also && rolling.skill}
              damage={rolling.skill === '피해'}
              dice={rolling.dice}
              secret={rolling.secret}
              quick={rolling.quick}
              sound={diceSettings.sound}
              onDone={() => finishRoll.current()}
            />
          )}
          {rolling?.also && !rolling.asking && (
            <DiceRoll speaker={rolling.speaker} skill={rolling.also.skill} dice={rolling.also.dice} quick={rolling.quick} sound={false} onDone={() => {}} />
          )}
          {paused && <button type="button" className="log-tail next-line" onClick={() => skipPause.current()}>눌러서 계속 ▾</button>}
          {waiting && !showing && <p className="entry-notice log-tail" role="status">{server ? 'GM이 생각하는 중…' : '판을 불러오는 중…'}</p>}
          {live && !server && !waiting && (
            <button type="button" onClick={() => { setWaiting(true); void openPlay(() => true) }}>다시 연결하기</button>
          )}
        </Log>
        {crewState && (
          <PartyTools
            key={`${crewState.now} ${state?.turnNo}`}
            party={crewState}
            hidden={cannotAct}
            gift={canGift ? { on: gift, onToggle: () => { setGiftOn(!gift); if (!gift) setMode('행동') } } : undefined}
            onMove={(move) => void send(move)}
          />
        )}
        {room && !over && (
          <div className="crew-tools">
            {waitsTurn && <p className="crew-rest">{crewState?.members.find(({ id }) => id === crewState.now)?.name}의 차례를 기다려요. 말과 카드 보여 주기는 할 수 있어요.</p>}
            <div className="crew-buttons">
              {canPass && <button type="button" disabled={busy} onClick={() => void send({ type: '넘기기' })}>차례 넘기기</button>}
            </div>
          </div>
        )}
        {gift && !cannotAct && (
          <p className="gift-note">‘{crewState?.gift?.title}’: 추천을 고르거나 행동을 써서 선언하면 굴리지 않고 해내요. 한 판에 한 번이에요.</p>
        )}
        {state?.combat?.lull && !cannotAct && !resting && (
          <LullBar lull={state.combat.lull} onHelp={showActions ? undefined : toggleActions} />
        )}
        {shop && !cannotAct && (
          <div className="shop-bar">
            <span>{shop.name}에 있어요.</span>
            <button type="button" onClick={() => setShopOpen(true)}>물건 보기</button>
          </div>
        )}
        {reportDone && <p className="report-toast" role="status">보냈어요. 알려 줘서 고마워요!</p>}
        {reporting?.seq !== undefined && server && (
          <Report
            entry={reporting}
            onClose={() => setReporting(null)}
            onSend={async (note) => {
              const seq = reporting.seq ?? 0
              try {
                await reportOdd(server.playId, seq, note)
                agreeReport()
                // 로그인한 계정이면 서버에도 적는다. 제미나이를 켜려면 서버의 기록이 있어야 한다.
                if (loadSession()) void setReportConsent(true).catch(() => {})
                setReported((old) => [...old, seq])
                return null
              } catch (error) {
                return error instanceof Error ? error.message : '보내지 못했어요. 잠시 뒤 다시 해 주세요.'
              }
            }}
          />
        )}
        {shop && shopOpen && <Shop shop={shop} gold={state?.gold ?? 0} items={state?.items ?? []} onBuy={buy} onClose={() => setShopOpen(false)} />}
        {madeList.length > 0 && !cannotAct && !resting && (
          <MadeBar made={madeList} picked={madePicked} disabled={cannotAct} onPick={setMadeKind} />
        )}
        {tracks.length > 0 && !cannotAct && (
          <TrackPicker tracks={tracks} disabled={cannotAct} onPick={(id) => void send(followTrack(id))} />
        )}
        {showActions && !cannotAct && !resting && state && tracks.length === 0 && (
          <ActionPanel state={state} disabled={cannotAct} focus={focus && canFocus} gift={gift} done={doneActions} onMove={pickAction} />
        )}
        {showActions && !live && (
          <div className="ready-actions">
            {sample.actions.map((action) => (
              <button
                key={action.label}
                type="button"
                disabled={cannotAct}
                onClick={() => declareLocally(action.label, action.skill)}
              >
                {action.label}
                <small>{action.skill} {totals.skills[action.skill]}</small>
                <small>실패하면 {action.cost}</small>
              </button>
            ))}
          </div>
        )}
        {/* 글이 나오거나 추천을 펼친 동안에는 접어서 읽을 자리를 넓힌다. */}
        {state?.combat && !resting && !over && !state.pending && !showing && !showActions && (
          <CombatPanel state={state} disabled={cannotAct} madeOn={madePicked !== ''} front={front} onFront={setPickedFront} onMove={(move) => void send(move)} />
        )}
        {state?.pending && !over && (askedOther
          // 방에서 GM의 물음은 물음을 받은 사람만 답한다. 서버도 막는다.
          ? <p className="crew-rest">{crewState?.members.find(({ id }) => id === crewState.now)?.name}의 선택을 기다려요.</p>
          : <PendingPanel pending={state.pending} disabled={busy} onAnswer={(yes) => void send({ type: '확인', yes })} />)}
        {over && (
          <div className="pending-panel">
            <button type="button" className="primary" disabled={busy} onClick={() => onEnd({ over, secrets: [], members: crewState?.members.flatMap(({ characterId, name, job, over: own }) => (own ? [{ characterId, name, job, over: own }] : [])) })}>
              결과 보기
            </button>
          </div>
        )}
        {!over && <form className="composer" onSubmit={sendRp}>
          <div className="composer-mode">
            <div className="mode-switch">
              {(['대사', '행동'] as const).map((name) => (
                <button key={name} type="button" aria-pressed={mode === name} onClick={() => setMode(name)}>
                  {name}
                </button>
              ))}
            </div>
            {mode === '행동' && (
              <select aria-label="판정할 기능" value={skill} onChange={(e) => setSkill(e.target.value)}>
                {live && <option value="">기능 고르기</option>}
                <optgroup label="기능">
                  {skills.map(({ name }) => (
                    <option key={name} value={name}>{name} {totals.skills[name]}</option>
                  ))}
                </optgroup>
                {/* 맞는 기능이 없을 때만 굴린다. 정신은 굴리지 않고 의지를 쓴다. */}
                {live && (
                  <optgroup label="능력치">
                    {stats.filter(({ name }) => name !== '정신').map(({ name }) => (
                      <option key={name} value={name}>{name} {totals.stats[name]}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            )}
            {mode === '행동' && !live && (
              <button type="button" aria-label="비밀 주사위" aria-pressed={secret} onClick={() => setSecret(!secret)}>
                비밀
              </button>
            )}
            {(mode === '행동' || showActions) && canFocus && (
              <button type="button" aria-pressed={focus} title={`이성치 ${MIND_COST}를 쓰고 유리하게 굴려요`} onClick={() => setFocus(!focus)}>
                집중
              </button>
            )}
            <button
              type="button"
              className="suggest"
              aria-pressed={showActions}
              onClick={toggleActions}
            >
              추천
              {!showActions && suggested.some((id) => !seenActions.includes(id)) && <Dot />}
            </button>
          </div>
          <div className="composer-line">
            <input
              aria-label={mode}
              placeholder={mode === '대사' ? `${myName}의 대사` : `${secretOn ? '비밀 ' : ''}행동 (개인정보는 쓰지 마세요)`}
              maxLength={200}
              autoComplete="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="primary" disabled={!text.trim() || cannotSend}>{mode === '대사' ? '말하기' : '선언'}</button>
          </div>
        </form>}
      </section>

      <section className="panel panel-handout" data-open={tab === 'handout'} aria-label="핸드아웃">
        <h2>핸드아웃</h2>
        {shelves.length > 1 && (
          <div className="shelves">
            {shelves.map((side) => {
              const cards = handouts.filter((handout) => shelfOf(handout) === side)
              return (
                <button key={side} type="button" aria-pressed={side === shelf} onClick={() => openShelf(side)}>
                  {solo && side === '내 것' ? '단서' : side} {cards.length}
                  {side !== shelf && cards.some(({ id }) => !readHandouts.includes(id)) && <Dot />}
                </button>
              )
            })}
          </div>
        )}
        <div className="handouts" ref={handoutBox}>
          {!handouts.some(isOnShelf) && <p className="entry-notice">아직 받은 핸드아웃이 없어요.</p>}
          {handouts.filter(isOnShelf).map((handout) => (
            <HandoutCard
              key={handout.id}
              handout={handout}
              solo={solo}
              crew={crew !== undefined}
              isNew={!readHandouts.includes(handout.id)}
              onRead={() => setReadHandouts((old) => [...old, handout.id])}
              onReveal={() => (live ? void send({ type: '뒤집기', targetId: handout.id }) : reveal(handout))}
              cannotReveal={live && (busy || over !== null || Boolean(state?.pending))}
              onInvestigate={() => investigate(handout)}
            />
          ))}
        </div>
      </section>

      {(!live || room) && (
        <section className="panel panel-chat" data-open={tab === 'chat'} aria-label="잡담">
          <h2>잡담</h2>
          <Log count={chats.length}>
            {chats.map((chat) => (
              <p key={chat.id} className="chat-line"><strong>{chat.nickname}</strong> {chat.text}</p>
            ))}
          </Log>
          <form className="composer" onSubmit={sendChat}>
            <div className="composer-line">
              <input
                aria-label="잡담"
                placeholder="플레이어끼리 잡담하기"
                maxLength={200}
                autoComplete="off"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
              />
              <button type="submit" className="primary" disabled={!chatText.trim()}>보내기</button>
            </div>
          </form>
        </section>
      )}
    </main>
  )
}

/** 새 핸드아웃을 더한다. 이미 있으면 새로 적힌 것으로 바꾼다. */
function withHandout(answer: PlayAnswer, added: PlayState['handouts'][number]): PlayAnswer {
  const { handouts } = answer.state
  const next = handouts.some(({ id }) => id === added.id) ? handouts.map((one) => (one.id === added.id ? added : one)) : [...handouts, added]
  return { ...answer, state: { ...answer.state, handouts: next } }
}

/** 서버가 보낸 핸드아웃을 카드 모양으로 바꾼다. */
function toCard({ id, title, text, how, evidence, back, flipped, turned, kind, face, owner, hidden }: PlayState['handouts'][number] & Pick<Handout, 'face'>, me: string): Handout {
  return { id, npc: kind === 'npc', face, title, how, evidence, front: text, owner: owner ?? me, mine: !owner || owner === me, hasSecret: Boolean(back ?? hidden), secret: back, revealed: Boolean(flipped), turned }
}

/** 주사위 글의 앞부분. “관찰 90, 1d100 = 12”면 “관찰 90” */
function skillOf({ text }: Omit<Entry, 'id'>) {
  return /^(.*), 1d/.exec(text)?.[1] ?? ''
}

/** 글 길이에 맞춘 읽는 시간(밀리초). 내가 한 말은 이미 아는 글이라 짧게 쉰다. */
function readingTime({ kind, text, npc }: Omit<Entry, 'id'>) {
  if ((kind === '대사' && !npc) || kind === '선언') return 300
  if (kind === '주사위') return 650
  return Math.min(3000, 350 + text.length * 25)
}

/** 서버가 답하기 전에는 가득 찬 값으로 보여 준다. */
function vitalsOf({ hp, mind }: Built, server: PlayAnswer | null) {
  return server?.state ?? { hp, hpMax: hp, mind, mindMax: mind }
}

function noticeOf(error: unknown): Omit<Entry, 'id'> {
  return { kind: '알림', text: error instanceof ApiError ? error.message : '문제가 생겼어요. 다시 시도해 주세요.' }
}

/** 서버에 저장된 판이 없으면 새로 시작하고, 다른 오류는 그대로 알린다. */
function ifLost(error: unknown): null {
  if (error instanceof ApiError && error.code === 'NO_PLAY') return null
  throw error
}

/** 처음에 골라 둘 기능: 가장 높은 것 */
function bestSkill({ skills: values }: Built): SkillName {
  return skills.map((s) => s.name).reduce((best, name) => (values[name] > values[best] ? name : best))
}

type MeterProps = { kind: 'hp' | 'mind' | 'threat' | 'guard'; label: string; value: number; max: number }

/** 숫자와 막대를 함께 보여 준다. */
function Meter({ kind, label, value, max }: MeterProps) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className={`meter ${kind}`}>
      <span>{label} <strong>{value}/{max}</strong></span>
      <span className="meter-bar" aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>
    </div>
  )
}

/** 아직 안 본 새 것이 있다는 표시 */
function Dot() {
  return <span className="dot" role="img" aria-label="새로 온 것 있음" />
}

type RollAskProps = { rolling: Rolling; onRoll: () => void; onAuto: () => void }

/** 내 주사위를 직접 굴리는 버튼. 결과는 굴린 뒤에만 보인다. */
function RollAsk({ rolling: { speaker, skill, secret }, onRoll, onAuto }: RollAskProps) {
  return (
    <div className={`entry-dice${secret ? ' secret' : ''}`} role="group" aria-label="주사위 굴리기">
      <small>{speaker}의 {secret ? '비밀 주사위' : '판정'}</small>
      {skill && <strong>{skill}</strong>}
      <div className="roll-ask">
        <button type="button" className="primary" onClick={onRoll}>굴리기</button>
        <button type="button" onClick={onAuto}>자동</button>
      </div>
    </div>
  )
}

type RpEntryProps = {
  entry: Entry
  mine: boolean
  job?: string
  onReveal: () => void
  /** 핸드아웃을 받았거나 새로 적혔다는 알림이면 그 핸드아웃 */
  handoutId?: string
  onHandout: (id: string) => void
  /** 이 자리에서 뒤집힌 핸드아웃 */
  flipped?: Handout
  /** 있으면 ‘이상해요’ 버튼을 보인다. */
  onReport?: () => void
  reported?: boolean
}

function RpEntry({ entry, mine, job, onReveal, handoutId, onHandout, flipped, onReport, reported }: RpEntryProps) {
  const flag = onReport && (
    <button type="button" className="report-flag" disabled={reported} onClick={onReport} aria-label={reported ? '이상해요를 보냈어요' : '이 말이 이상해요'}>
      {reported ? '보냈어요' : '이상해요'}
    </button>
  )
  if (entry.kind === '대사') {
    return (
      <div className="entry-line" data-mine={mine} data-npc={Boolean(entry.npc)}>
        {entry.npc
          ? <NpcFace name={entry.speaker ?? '?'} extra={entry.npc === '단역'} face={entry.face} />
          : <Face name={entry.speaker ?? '?'} job={job} />}
        <div>
          <strong>{entry.speaker}</strong>
          <p><RolledText entry={entry} /></p>
          {flag}
        </div>
      </div>
    )
  }
  if (entry.kind === '주사위') {
    if (entry.secret) return <SecretDice entry={entry} onReveal={onReveal} />
    return (
      <div className="entry-dice">
        <small>{entry.speaker ? `${entry.speaker}의 ${entry.text.startsWith('피해,') ? '피해' : '판정'}` : 'GM의 주사위'}</small>
        <DiceResult entry={entry} />
      </div>
    )
  }
  if (entry.kind === '선언') {
    return <p className="entry-declare"><span>행동</span> <strong>{entry.speaker}</strong> {entry.text}</p>
  }
  if (flipped?.secret) return <FlipCard title={flipped.title} front={flipped.front} back={flipped.secret} onOpen={() => onHandout(flipped.id)} />
  if (handoutId !== undefined) {
    return <button type="button" className="handout-link" onClick={() => onHandout(handoutId)}>{entry.text} 보기 ›</button>
  }
  if (entry.tip) return <p className="entry-tip"><strong>TIP</strong><span><RolledText entry={entry} /></span></p>
  if (entry.kind === '알림') return <p className="entry-notice"><RolledText entry={entry} /></p>
  return <div className="entry-gm"><small>GM</small><p><RolledText entry={entry} /></p>{flag}</div>
}

/** 주사위로 정해진 말은 누르거나 마우스를 올리면 어떤 주사위였는지 보인다. */
function RolledText({ entry: { text, rolled } }: { entry: Entry }) {
  const [open, setOpen] = useState(false)
  const found = rolled?.find((one) => text.includes(one.text))
  if (!found) return text
  const at = text.indexOf(found.text)
  return (
    <>
      {text.slice(0, at)}
      <button
        type="button"
        className="rolled"
        aria-label={`${found.text}, 주사위 ${found.dice}`}
        data-open={open}
        onClick={() => setOpen(!open)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}
      >
        {found.text}
        <span className="rolled-dice" aria-hidden="true">{found.dice}</span>
      </button>
      {text.slice(at + found.text.length)}
    </>
  )
}

/** 나온 눈을 크게 보여 준다. 서버가 보낸 글의 모양이 다르면 글을 그대로 보여 준다. */
function DiceResult({ entry }: { entry: Entry }) {
  const [, skill, sides, roll, more] = /^(?:(.*), )?1d(\d+(?:\+\d+)?) = (\d+)(.*)$/.exec(entry.text) ?? []
  // 서버는 “(유리함: 첫 주사위, 보너스 주사위)”로 적는다. 보너스가 더 낮을 때만 바뀐 것이다.
  const found = /\((유리함|불리함): (\d+), (\d+)\)/.exec(more ?? '')
  const penalty = found?.[1] === '불리함'
  const bonus = found && (penalty ? Number(found[3]) > Number(found[2]) : Number(found[3]) < Number(found[2])) ? found : null
  return (
    <>
      {entry.declared && <p>▶ {entry.declared}</p>}
      {roll ? (
        <p className="dice-numbers">
          {skill && <span>{skill}</span>}
          <span>1d{sides} = <strong>{roll}</strong></span>
        </p>
      ) : <p>{entry.text}</p>}
      {more && !bonus && <small>{more.trim()}</small>}
      {bonus && (
        <small className={penalty ? 'bonus-note penalty' : 'bonus-note'}>
          <span className="bonus-chip">{bonus[3]}</span>
          {penalty ? '불리한 주사위가 더 나빠서 바뀌었어요.' : '보너스 주사위가 더 좋아서 바뀌었어요.'} (처음 {bonus[2]})
        </small>
      )}
      {entry.result && <strong className="dice-grade" data-grade={entry.result}>{entry.result}</strong>}
      {entry.grown && <p><small>판이 끝나면 {entry.grown} +1</small></p>}
    </>
  )
}

/** 받침에 맞춰 이/가를 붙인다. */
function withSubject(name: string) {
  const code = name.charCodeAt(name.length - 1) - 0xac00
  const noFinal = code >= 0 && code <= 11171 && code % 28 === 0
  return name + (noFinal ? '가' : '이')
}

function SecretDice({ entry, onReveal }: { entry: Entry; onReveal: () => void }) {
  const [asking, setAsking] = useState(false)

  if (!entry.speaker) {
    return (
      <div className="entry-dice secret">
        <small>GM의 비밀 주사위</small>
        <p>뒤에서 뭔가 굴러가는 소리가 들린다…</p>
      </div>
    )
  }
  if (!entry.text) {
    return (
      <p className="entry-dice secret">{withSubject(entry.speaker)} 비밀 주사위를 굴렸어요.</p>
    )
  }
  return (
    <div className="entry-dice secret">
      <small>{entry.speaker}의 비밀 주사위 · 나만 보임</small>
      <DiceResult entry={entry} />
      {asking ? (
        <div className="handout-ask">
          <p>공개하면 다시 숨길 수 없어요. 공개할까요?</p>
          <button type="button" onClick={() => setAsking(false)}>취소</button>
          <button type="button" className="danger" onClick={onReveal}>공개</button>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)}>모두에게 공개하기</button>
      )}
    </div>
  )
}

/** 새 글로 내려가는 데 걸리는 시간(밀리초) */
const GLIDE = 150

/** 나온 글. ‘눌러서 계속’ 같은 꼬리는 뺀다. */
const linesIn = (box: HTMLElement) => ([...box.children] as HTMLElement[]).filter((child) => !child.classList.contains('log-tail'))

/** 새 글이 오면 아래로 내린다. 위를 읽는 중이면 그대로 두고 버튼만 보여 준다. */
function Log({ count, onTap, children }: { count: number; onTap?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const atBottom = useRef(true)
  // 가려지기 전에 맨 아래를 보고 있었는지
  const wasAtBottom = useRef(false)
  const lastTop = useRef(0)
  const gliding = useRef(0)
  // 다른 탭에 있어서 가려져 있는지. 한 번도 안 열었으면 null이다.
  const hidden = useRef<boolean | null>(null)
  // 가려질 때까지 나온 글의 수
  const read = useRef(0)
  const [hasNew, setHasNew] = useState(false)

  function stopGlide() {
    cancelAnimationFrame(gliding.current)
    gliding.current = 0
  }

  /** 브라우저의 부드러운 스크롤은 빠르기를 정할 수 없어 직접 내린다. */
  function glide(el: HTMLElement, top: number) {
    const from = el.scrollTop
    const begin = performance.now()
    const move = (now: number) => {
      const part = Math.min(1, Math.max(0, now - begin) / GLIDE)
      el.scrollTop = from + (top - from) * (1 - (1 - part) ** 2)
      lastTop.current = el.scrollTop
      gliding.current = part < 1 ? requestAnimationFrame(move) : 0
    }
    gliding.current = requestAnimationFrame(move)
  }

  /** 새 글로 내려간다. 화면보다 긴 글은 첫 줄부터 보이게 한다. */
  function toNewest(smooth: boolean) {
    const el = box.current
    if (!el) return
    const newest = linesIn(el).at(-1)
    const top = Math.min(el.scrollHeight - el.clientHeight, (newest?.offsetTop ?? 0) - 8)
    // 지난 글을 한꺼번에 불러왔을 때는 바로 간다.
    const near = top - el.scrollTop < el.clientHeight * 2
    stopGlide()
    if (smooth && near && !prefersStill()) {
      glide(el, top)
    } else {
      el.scrollTop = top
      lastTop.current = el.scrollTop
    }
  }

  useEffect(() => {
    // 다른 탭에 있는 동안 온 글은 돌아왔을 때 보던 곳에서 이어 읽게 한다.
    if (hidden.current && atBottom.current) {
      atBottom.current = false
      wasAtBottom.current = true
    }
    if (atBottom.current) toNewest(true)
    else setHasNew(true)
  }, [count])

  // 탭을 열거나 추천을 펼쳐 높이가 바뀌어도 맨 아래를 유지한다.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const el = box.current!
      if (el.clientHeight === 0) {
        if (hidden.current === false) {
          hidden.current = true
          read.current = linesIn(el).length
        }
        return
      }
      const returned = hidden.current === true
      hidden.current = false
      if (atBottom.current) toNewest(false)
      else if (returned) {
        // 보던 곳에서 이어 읽도록 그동안 온 첫 글을 맨 위에 둔다. 짧으면 맨 아래까지 내려간다.
        const unread = wasAtBottom.current ? linesIn(el)[read.current] : undefined
        el.scrollTop = unread ? unread.offsetTop - 8 : lastTop.current
        lastTop.current = el.scrollTop
        // 새 글까지 다 보이는 자리면 다시 맨 아래로 본다.
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 40) {
          atBottom.current = true
          setHasNew(false)
        }
      }
      wasAtBottom.current = false
    })
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  function onScroll() {
    const el = box.current
    // 가려진 탭은 높이가 0이라 위치를 알 수 없다.
    if (!el || el.clientHeight === 0) return
    // 내려가는 동안 글이 바뀌어 밀린 것은 위로 올린 것이 아니다.
    if (gliding.current) return
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 40
    // 전투 버튼이 나와 높이만 줄었을 때는 위를 읽는 것이 아니다. 위로 올렸을 때만 멈춘다.
    if (near || el.scrollTop < lastTop.current) atBottom.current = near
    lastTop.current = el.scrollTop
    if (atBottom.current) setHasNew(false)
  }

  return (
    <div className="log-wrap">
      <div
        className="log"
        ref={box}
        onScroll={onScroll}
        onWheel={stopGlide}
        onTouchStart={stopGlide}
        onClick={(event) => { if (!(event.target as Element).closest('button')) onTap?.() }}
        tabIndex={0}
      >
        {children}
      </div>
      {hasNew && <button type="button" className="new-entry" onClick={() => { atBottom.current = true; setHasNew(false); toNewest(true) }}>새 글 ↓</button>}
    </div>
  )
}

type HandoutCardProps = {
  handout: Handout
  solo: boolean
  /** 혼자서 여럿을 조종한다. 동료의 비밀은 그 동료로 바꿔서 본다. */
  crew: boolean
  /** 지금은 뒤집을 수 없을 때 */
  cannotReveal: boolean
  isNew: boolean
  onRead: () => void
  onReveal: () => void
  onInvestigate: () => void
}

function HandoutCard({ handout, solo, crew, cannotReveal, isNew, onRead, onReveal, onInvestigate }: HandoutCardProps) {
  // 이야기 속에서 뒤집힌 카드는 직접 돌리기 전까지 뒷면을 보인다.
  const [chosen, setTurned] = useState<boolean>()
  const turned = chosen ?? Boolean(handout.turned)
  // 캐릭터를 바꿔서 못 보게 된 뒷면은 다시 덮는다.
  const back = turned && Boolean(handout.secret)
  const paper = useRef<HTMLDivElement>(null)
  const turning = useRef(false)

  /** 종이를 반 바퀴 돌린다. 옆으로 섰을 때 글을 바꾸고, 돌아오면서 새 글의 높이로 맞춘다. */
  async function turn(next: boolean) {
    const el = paper.current
    if (turning.current) return
    if (!el || prefersStill()) return setTurned(next)
    turning.current = true
    const way = next ? 1 : -1
    const height = el.offsetHeight
    const flat = { transform: 'perspective(900px) rotateY(0deg) scale(1)', filter: 'brightness(1)' }
    const edge = (side: number) => ({ transform: `perspective(900px) rotateY(${side * 89}deg) scale(0.96)`, filter: 'brightness(0.8)' })
    const away = el.animate([flat, edge(way)], { duration: 190, easing: 'ease-in', fill: 'forwards' })
    // 도중에 카드가 사라지면 멈춘 것으로 본다.
    await away.finished.catch(() => {})
    flushSync(() => setTurned(next))
    const newHeight = el.offsetHeight
    away.cancel()
    el.animate(
      [
        { ...edge(-way), height: `${height}px`, overflow: 'hidden' },
        { ...flat, height: `${newHeight}px`, overflow: 'hidden' },
      ],
      { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
    )
    turning.current = false
  }
  const [asking, setAsking] = useState(false)

  return (
    <article className="handout" data-id={handout.id} tabIndex={-1} onClick={isNew ? onRead : undefined}>
      <div className="handout-head">
        {handout.npc && <NpcFace name={handout.title} face={handout.face} />}
        <div>
          <h3>{handout.title}{handout.evidence && <span className="tag">증거</span>}{isNew && <Dot />}</h3>
          {handout.how && <small>{handout.how.replace(/:\s*/, ' · ')}</small>}
        </div>
      </div>
      {!solo && !handout.npc && (
        <small>
          {/* 모두가 받은 카드에도 주인이 오지 않으므로, 혼자서 여럿을 조종할 때는 동료의 카드에만 이름을 적는다. */}
          {[
            !(crew && handout.mine) && `받은 사람: ${handout.owner}`,
            handout.hasSecret && (handout.revealed ? '비밀 공개됨' : '비밀 있음'),
          ].filter(Boolean).join(' · ')}
        </small>
      )}
      <div className="handout-text" ref={paper}>
        {handout.hasSecret && <small>{!back ? '앞면' : solo ? '뒷면' : '뒷면(비밀)'}</small>}
        <HandoutText text={(back && handout.secret) || handout.front} />
      </div>

      {handout.secret && (
        <button type="button" onClick={() => void turn(!back)}>
          {back ? '앞면 보기' : solo || handout.revealed ? '뒷면 보기' : '뒷면 나 혼자 보기'}
        </button>
      )}
      {!solo && handout.mine && handout.hasSecret && !handout.revealed && !asking && (
        <button type="button" disabled={cannotReveal} onClick={() => setAsking(true)}>모두에게 공개하기</button>
      )}
      {asking && handout.mine && !handout.revealed && (
        <div className="handout-ask">
          <p>공개하면 다시 숨길 수 없어요. 공개할까요?</p>
          <button type="button" onClick={() => setAsking(false)}>취소</button>
          <button type="button" className="danger" disabled={cannotReveal} onClick={() => { if (!back) void turn(true); onReveal() }}>공개</button>
        </div>
      )}
      {crew && handout.hasSecret && !handout.secret && (
        <p className="entry-notice">뒷면은 {handout.owner}만 볼 수 있어요. {handout.owner}의 차례로 바꾸면 보여요.</p>
      )}
      {!crew && !handout.mine && handout.hasSecret && !handout.secret && (
        <button type="button" onClick={onInvestigate}>비밀 알아내기</button>
      )}
    </article>
  )
}
