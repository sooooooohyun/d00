import { useCallback, useEffect, useRef, useState } from 'react'
import AccountScreen from './AccountScreen.tsx'
import { backUpBeforeLogin, fetchRoster, loadSignedIn, loginGoogle, logout, markAge, sendRoster, withdrawAccount, type Account } from './account.ts'
import CharacterCreate, { CREATE_STEPS } from './CharacterCreate.tsx'
import CharacterGrow from './CharacterGrow.tsx'
import CharacterList from './CharacterList.tsx'
import { loadRoster, saveRoster, type Character, type Mode, type Play, type Roster } from './characters.ts'
import Endings from './Endings.tsx'
import { buyWeapon, finishAdventure, giveUp } from './growth.ts'
import CharacterReallocate from './CharacterReallocate.tsx'
import ModeSelect from './ModeSelect.tsx'
import Birth from './Birth.tsx'
import GeminiAsk from './GeminiAsk.tsx'
import { shouldAskGemini } from './gemini.ts'
import Nickname from './Nickname.tsx'
import PartyCast from './PartyCast.tsx'
import PartyEntry from './PartyEntry.tsx'
import PartyResult from './PartyResult.tsx'
import People from './People.tsx'
import { practiceMates, quitPlay, startParty, startPlay as startSolo } from './play.ts'
import type { Ending, MemberOver, PlayResult } from './playResult.ts'
import { canPractice, castOf, loadCast, saveCast, type Cast } from './practice.ts'
import { markStarted } from './quests.ts'
import { fillRecords } from './records.ts'
import Result from './Result.tsx'
import RoomScreen from './RoomScreen.tsx'
import { createRoom, joinRoom, leaveRoom, loadRoomCode, peekRoom, saveRoomCode } from './room.ts'
import Rulebook, { RulebookOver } from './Rulebook.tsx'
import { parseTopics } from './rulebook.ts'
import { useMadeBook } from './useMadeBook.ts'
import ScenarioSelect from './ScenarioSelect.tsx'
import Session from './Session.tsx'
import Start from './Start.tsx'
import WeaponShop from './WeaponShop.tsx'
import WeaponSelect from './WeaponSelect.tsx'

type Screen =
  | { name: 'start' }
  /** 처음 들어올 때 한 번 */
  | { name: 'nickname' }
  | { name: 'account' }
  /** 이미 가입한 계정이 로그인할 때 제미나이를 한 번만 묻는다. next: 끝나고 갈 곳 */
  | { name: 'geminiAsk'; next: 'mode' | 'create' }
  /** first: 첫 로그인이라 만들고 나면 놀이 방식 화면으로 간다. */
  | { name: 'create'; first: boolean; step: number }
  | { name: 'characters' }
  | { name: 'grow'; id: string }
  | { name: 'reallocate'; id: string }
  | { name: 'shop'; id: string }
  | { name: 'mode' }
  | { name: 'endings' }
  | { name: 'rulebook'; topic?: string }
  | { name: 'party' }
  /** 만난 인물과 호감도 */
  | { name: 'people' }
  /** open: 펼친 책의 제목 */
  | { name: 'scenario'; mode: Mode | 'practice'; open?: string }
  /** 혼자서 조종할 캐릭터들 고르기 */
  | { name: 'cast'; scenarioId: string; title: string; players: { min: number; max: number } }
  /** room: 함께 하기의 방을 만들거나(create) 코드로 들어가는(join) 중이면 */
  | { name: 'weapon'; scenarioId: string; title: string; room?: 'create' | { join: string } }
  /** 어떤 판인지는 캐릭터의 play에 있다. rules: 위에 겹쳐 연 룰북과 읽고 있는 주제 */
  | { name: 'session'; rules?: { topic?: string } }
  | { name: 'result'; result: PlayResult }

// 지금 화면을 브라우저 방문 기록에 담는다. 휴대폰의 뒤로 가기와 새로고침이 그대로 된다.
function currentScreen(): Screen {
  return (history.state as Screen | null) ?? { name: 'start' }
}

export default function App() {
  const [screen, setScreen] = useState(currentScreen)
  const [roster, setRoster] = useState(loadRoster)
  const [account, setAccount] = useState<Account | null>(loadSignedIn)
  const [logging, setLogging] = useState(false)
  const [loginProblem, setLoginProblem] = useState<string | null>(null)
  // 구글 버튼은 한 번만 그려야 해서 부르는 함수를 바꾸지 않고, 최신 캐릭터는 여기서 읽는다.
  const rosterNow = useRef(roster)
  rosterNow.current = roster
  // 이 화면을 열어 둔 동안만 기억한다. 새로 고치면 다시 확인한다.
  const [ageChecked, setAgeChecked] = useState(false)
  const character = roster.characters.find((c) => c.id === roster.selectedId)
  // 스킬 만들기가 열린 캐릭터에게만 룰북 맨 아래에 절이 붙는다.
  const madeBook = useMadeBook(character)
  const extraTopics = madeBook ? parseTopics(madeBook.chapter) : undefined

  // 로그인이 풀리면 시작 화면에서 다시 로그인하게 한다. 캐릭터는 이 브라우저에 남아 있다.
  useEffect(() => {
    const lost = () => { setAccount(null); setRoster(loadRoster()) }
    window.addEventListener('session-lost', lost)
    return () => window.removeEventListener('session-lost', lost)
  }, [])

  useEffect(() => {
    const onPopState = () => setScreen(currentScreen())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // 하던 판이 있으면 새 판을 고르는 화면 대신 이어 하기와 포기하기가 있는 화면을 보여 준다.
  const isBlocked = Boolean(character?.play) && ['party', 'scenario', 'weapon', 'cast'].includes(screen.name)

  // 방문 기록도 바꿔 둔다. 그대로 두면 캐릭터를 바꾸고 돌아올 때 고르던 화면이 갑자기 나온다.
  useEffect(() => {
    if (!isBlocked) return
    history.replaceState({ name: 'mode' }, '')
  }, [isBlocked])

  // 인지도가 없던 때의 캐릭터를 한 번 채운다. 기다리는 동안 바뀐 것은 덮어쓰지 않는다.
  useEffect(() => {
    void Promise.all(loadRoster().characters.map(fillRecords)).then((filled) => {
      setRoster((latest) => {
        if (!latest.characters.some((one) => !one.renown)) return latest
        const next = { ...latest, characters: latest.characters.map((one) => {
          const { renown, bonds } = filled.find(({ id }) => id === one.id) ?? {}
          return one.renown || !renown ? one : { ...one, renown, bonds: one.bonds ?? bonds }
        }) }
        saveRoster(next)
        return next
      })
    })
  }, [])

  // 로그인해 있으면 앱을 열 때 계정의 캐릭터를 한 번 받아 와서, 다른 기기에서 지운 캐릭터가 이 기기에서 되살아나지 않게 한다.
  // 기다리는 동안 이 기기에서 바꾼 것이 있으면 덮어쓰지 않는다. 계정이 비어 있으면 이 기기의 것을 그대로 둔다.
  useEffect(() => {
    const before = JSON.stringify(loadRoster().characters)
    void fetchRoster().then((list) => {
      if (!list?.length) return
      setRoster((latest) => {
        if (JSON.stringify(latest.characters) !== before || JSON.stringify(list) === before) return latest
        const next = { characters: list, selectedId: list.some(({ id }) => id === latest.selectedId) ? latest.selectedId : list[0].id }
        saveRoster(next)
        return next
      })
    })
  }, [])

  function show(next: Screen) {
    setScreen(next)
    window.scrollTo(0, 0)
  }

  function go(next: Screen) {
    history.pushState(next, '')
    show(next)
  }

  function replace(next: Screen) {
    history.replaceState(next, '')
    show(next)
  }

  const back = () => history.back()

  /** 구글 로그인 표를 서버에 보여 주고, 있는 계정이면 계정의 캐릭터와 합쳐서 들어간다. */
  const login = useCallback(async (idToken: string) => {
    setLogging(true)
    setLoginProblem(null)
    try {
      backUpBeforeLogin()
      const local = loadRoster()
      const result = await loginGoogle(idToken, local)
      if (result.newcomer) {
        setAccount(null)
        setAgeChecked(false)
        go({ name: 'nickname' })
        return
      }
      const characters = result.characters ?? local.characters
      const next = { characters, selectedId: characters.some(({ id }) => id === local.selectedId) ? local.selectedId : (characters[0]?.id ?? null) }
      setAccount(result.account)
      updateRoster(next)
      const where = characters.length ? 'mode' : 'create'
      if (result.account && await shouldAskGemini(result.account)) go({ name: 'geminiAsk', next: where })
      else go(where === 'mode' ? { name: 'mode' } : { name: 'create', first: true, step: 0 })
    } catch (error) {
      setLoginProblem((error as Error).message)
    } finally {
      setLogging(false)
    }
  }, [])

  function updateRoster(next: Roster) {
    setRoster(next)
    saveRoster(next)
  }

  function addCharacter(added: Character, first: boolean) {
    updateRoster({ characters: [...roster.characters, added], selectedId: added.id })
    // 뒤로 가도 만들기 화면이 다시 나오지 않게 만들기 전 화면까지 돌아간다.
    if (first) window.addEventListener('popstate', () => go({ name: 'mode' }), { once: true })
    history.go(-CREATE_STEPS)
  }

  function changeCharacter(changed: Character) {
    updateRoster({ ...roster, characters: roster.characters.map((c) => (c.id === changed.id ? changed : c)) })
  }

  const [roomBusy, setRoomBusy] = useState(false)
  const [roomProblem, setRoomProblem] = useState('')

  /** 방을 만들거나 방에 들어가고, 이 캐릭터를 그 판에 묶어 대기실(모험 화면)로 간다. */
  async function enterRoom(who: Character, how: 'create' | { join: string }, scenarioId: string, title: string, weapon: string) {
    setRoomBusy(true)
    setRoomProblem('')
    try {
      const view = how === 'create' ? await createRoom(scenarioId, who, weapon) : await joinRoom(how.join, who, weapon, scenarioId)
      saveRoomCode(view.code)
      startPlay({ mode: 'party', scenarioId, title, weapon })
    } catch (error) {
      setRoomProblem((error as Error).message)
    } finally {
      setRoomBusy(false)
    }
  }

  function startPlay(play: Play) {
    if (!character) return
    markStarted(character.id, play.scenarioId)
    changeCharacter({ ...character, play })
    go({ name: 'session' })
  }

  /** 하던 판이 혼자서 여럿을 조종하는 파티면 그 파티 */
  function crewOf(one: Character | undefined) {
    if (one?.play?.mode !== 'party') return null
    const crew = castOf(loadCast(), roster)
    return crew.some(({ character: { id } }) => id === one.id) ? crew : null
  }

  /** 함께 간 내 캐릭터 모두에 하던 판을 적는다. 연습용 동료는 적지 않는다. */
  function startCrew(cast: Cast, scenarioId: string, title: string) {
    const weaponOf = new Map(cast.map(({ characterId, weapon }) => [characterId, weapon]))
    const characters = roster.characters.map((c) => (weaponOf.has(c.id) ? { ...c, play: { mode: 'party' as const, scenarioId, title, weapon: weaponOf.get(c.id)! } } : c))
    const selectedId = weaponOf.has(roster.selectedId ?? '') ? roster.selectedId : characters.find(({ id }) => weaponOf.has(id))!.id
    saveCast(cast)
    updateRoster({ characters, selectedId })
    go({ name: 'session' })
  }

  function finishCrew(ending: Ending, members: MemberOver[]) {
    const { play } = character!
    const overOf = new Map(members.map(({ characterId, over }) => [characterId, over]))
    const characters = roster.characters.map((c) => {
      const over = overOf.get(c.id)
      return over && c.play ? finishAdventure(c, over) : c
    })
    updateRoster({ ...roster, characters })
    saveCast([])
    saveRoomCode(null)
    const seen = members.map((member) => ({ ...member, seenEndings: characters.find(({ id }) => id === member.characterId)?.endings[play!.scenarioId] }))
    const first = seen.find(({ characterId }) => characterId === character!.id) ?? seen[0]
    replace({ name: 'result', result: { ...ending, members: seen, over: first.over, seenEndings: first.seenEndings, characterId: first.characterId, title: play!.title, party: true } })
  }

  function finishPlay(ending: Ending) {
    if (!character?.play) return
    if (ending.members?.length) return finishCrew(ending, ending.members)
    const { mode, scenarioId, title } = character.play
    const finished = finishAdventure(character, ending.over)
    changeCharacter(finished)
    // 뒤로 가도 끝난 판이 다시 열리지 않게 바꿔 끼운다.
    replace({ name: 'result', result: { ...ending, characterId: character.id, title, party: mode === 'party', seenEndings: finished.endings[scenarioId] } })
  }

  function revealSecret(result: PlayResult, secretId: number) {
    const secrets = result.secrets.map((dice) => (dice.id === secretId ? { ...dice, secret: false } : dice))
    const next: Screen = { name: 'result', result: { ...result, secrets } }
    history.replaceState(next, '')
    setScreen(next)
  }

  /** 파티의 결과 화면에서 다른 캐릭터의 결과를 본다. */
  function showMember(result: PlayResult, characterId: string) {
    const member = result.members?.find((one) => one.characterId === characterId)
    if (!member) return
    const next: Screen = { name: 'result', result: { ...result, characterId, over: member.over, seenEndings: member.seenEndings } }
    history.replaceState(next, '')
    setScreen(next)
  }

  /** 방을 나왔다. 판 도중에 나온 것이면 포기한 만큼 잃는다. */
  function leftRoom(id: string, cost: Parameters<typeof giveUp>[1] | null) {
    saveRoomCode(null)
    setRoster((latest) => {
      const next = { ...latest, characters: latest.characters.map((c) => (c.id === id && c.play ? giveUp(c, cost ?? 0) : c)) }
      saveRoster(next)
      return next
    })
  }

  async function giveUpPlay(id: string) {
    const quitter = roster.characters.find((c) => c.id === id)
    // 방에서 하던 판이면 방에서 나가는 것이 포기다. 방이 이미 없으면 잃는 것도 없다.
    if (quitter?.play?.mode === 'party' && loadRoomCode() && !crewOf(quitter)) {
      const code = loadRoomCode()!
      const left = await leaveRoom(code).catch(() => null)
      leftRoom(id, left?.cost ?? null)
      return
    }
    // 혼자서 조종하던 파티는 모두 함께 포기한다.
    const quitters = crewOf(quitter)?.map(({ character: one }) => one.id) ?? [id]
    const cost = await quitPlay(quitter?.play?.playId)
    if (quitters.length > 1) saveCast([])
    const costOf = (characterId: string) => cost.members?.find((one) => one.characterId === characterId) ?? cost
    // 기다리는 동안 바뀐 것을 덮어쓰지 않게 지금 값에서 고친다.
    setRoster((latest) => {
      const next = { ...latest, characters: latest.characters.map((c) => (quitters.includes(c.id) && c.play ? giveUp(c, costOf(c.id)) : c)) }
      saveRoster(next)
      return next
    })
  }

  function deleteCharacter(id: string) {
    const characters = roster.characters.filter((c) => c.id !== id)
    const selectedId = roster.selectedId === id ? (characters[0]?.id ?? null) : roster.selectedId
    updateRoster({ characters, selectedId })
  }

  const characterList = (
    <CharacterList
      roster={roster}
      onBack={back}
      onPick={(id) => { updateRoster({ ...roster, selectedId: id }); back() }}
      onGrow={(id) => go({ name: 'grow', id })}
      onShop={(id) => go({ name: 'shop', id })}
      onDelete={deleteCharacter}
      onCreate={() => go({ name: 'create', first: false, step: 0 })}
      onContinue={(id) => { updateRoster({ ...roster, selectedId: id }); go({ name: 'session' }) }}
      onGiveUp={(id) => { void giveUpPlay(id) }}
    />
  )

  /** 로그인하고 나서 처음 보는 화면 */
  const firstScreen: Screen = roster.characters.length ? { name: 'mode' } : { name: 'create', first: true, step: 0 }

  const modeSelect = (
    <ModeSelect
      onAccount={() => go({ name: 'account' })}
      account={account}
      character={character}
      onBack={back}
      onCharacters={() => go({ name: 'characters' })}
      onEndings={() => go({ name: 'endings' })}
      onRulebook={() => go({ name: 'rulebook' })}
      onPick={(mode) => go(mode === 'solo' ? { name: 'scenario', mode } : { name: 'party' })}
      onContinue={() => go({ name: 'session' })}
      onGiveUp={() => { if (character) void giveUpPlay(character.id); replace({ name: 'mode' }) }}
    />
  )

  if (isBlocked) return modeSelect

  switch (screen.name) {
    case 'start':
      // 임시: 구글 로그인을 붙이면 로그인에 성공했을 때만 넘어간다.
      return (
        <Start
          account={account}
          busy={logging}
          problem={loginProblem}
          onToken={login}
          onEnter={() => go(firstScreen)}
          onSwitch={() => { void logout().then(() => { setAccount(null); setRoster(loadRoster()) }).catch((error: Error) => setLoginProblem(error.message)) }}
        />
      )
    case 'nickname':
      if (!ageChecked) return <Birth onBack={back} onDone={() => {
        setAgeChecked(true)
        // 로그인해 둔 계정이 나이 확인만 빠졌으면 확인만 하고 들어간다.
        if (account) { setAccount(markAge(account)); replace(firstScreen) }
      }} />
      return <Nickname onBack={back} onDone={(added) => {
        setAccount(added)
        // 이 브라우저에 있던 캐릭터를 새 계정에 바로 올린다.
        void sendRoster(rosterNow.current).catch(() => {})
        replace(firstScreen)
      }} />
    case 'geminiAsk':
      if (!account) return modeSelect
      return <GeminiAsk account={account} onDone={() => replace(screen.next === 'mode' ? { name: 'mode' } : { name: 'create', first: true, step: 0 })} />
    case 'account':
      return (
        <AccountScreen
          account={account}
          onRenamed={setAccount}
          onBack={back}
          onLogout={async () => { await logout(); setAccount(null); setRoster(loadRoster()); replace({ name: 'start' }) }}
          onWithdraw={async () => { await withdrawAccount(); setAccount(null); setRoster(loadRoster()); replace({ name: 'start' }) }}
        />
      )
    case 'create':
      return (
        <CharacterCreate
          step={screen.step}
          onBack={back}
          onNext={() => go({ ...screen, step: screen.step + 1 })}
          onCreate={(added) => addCharacter(added, screen.first)}
        />
      )
    case 'characters':
      return characterList
    case 'grow': {
      const growing = roster.characters.find((c) => c.id === screen.id)
      // 지웠거나 모험 중인 캐릭터의 화면으로 방문 기록을 따라 돌아온 경우
      if (!growing || growing.play) return characterList
      return (
        <CharacterGrow
          character={growing}
          onBack={back}
          onChange={changeCharacter}
          onReallocate={() => go({ name: 'reallocate', id: growing.id })}
        />
      )
    }
    case 'reallocate': {
      const target = roster.characters.find((c) => c.id === screen.id)
      if (!target || target.play) return characterList
      return (
        <CharacterReallocate
          character={target}
          onBack={back}
          onDone={(changed) => { changeCharacter(changed); back() }}
        />
      )
    }
    case 'shop': {
      const buyer = roster.characters.find((c) => c.id === screen.id)
      if (!buyer || buyer.play) return characterList
      return <WeaponShop character={buyer} onBack={back} onBuy={(name) => changeCharacter(buyWeapon(buyer, name))} onChange={changeCharacter} />
    }
    case 'mode':
      return modeSelect
    case 'endings':
      return character ? <Endings character={character} onBack={back} /> : modeSelect
    case 'party':
      // 임시: 서버를 붙이면 코드가 맞는지 확인하고 들어간다.
      return (
        <PartyEntry
          onBack={back}
          onCreate={() => go({ name: 'scenario', mode: 'party' })}
          onPractice={canPractice() ? () => go({ name: 'scenario', mode: 'practice' }) : undefined}
          onJoin={async (code) => {
            try {
              const found = await peekRoom(code)
              go({ name: 'weapon', scenarioId: found.scenarioId, title: found.title, room: { join: found.code } })
              return null
            } catch (error) {
              return (error as Error).message
            }
          }}
        />
      )
    case 'scenario':
      return (
        <ScenarioSelect
          mode={screen.mode}
          character={character}
          onBack={back}
          open={screen.open}
          onOpen={(open) => { history.pushState({ ...screen, open }, ''); setScreen({ ...screen, open }) }}
          onPeople={() => go({ name: 'people' })}
          onOnly={({ id, title }) => replace({ name: 'weapon', scenarioId: id, title })}
          onPick={({ id, title, players = { min: 2, max: 4 } }) =>
            go(screen.mode === 'solo' ? { name: 'weapon', scenarioId: id, title }
              : screen.mode === 'practice' ? { name: 'cast', scenarioId: id, title, players }
                : { name: 'weapon', scenarioId: id, title, room: 'create' })}
        />
      )
    case 'rulebook':
      return (
        <Rulebook
          topic={screen.topic}
          extra={extraTopics}
          onTopic={(topic) => go({ name: 'rulebook', topic })}
          onNext={(topic) => replace({ name: 'rulebook', topic })}
          onBack={back}
        />
      )
    case 'people':
      return character ? <People character={character} onBack={back} /> : modeSelect
    case 'cast':
      return (
        <PartyCast
          characters={roster.characters}
          selectedId={roster.selectedId}
          title={screen.title}
          players={screen.players}
          onBack={back}
          onStart={(cast) => startCrew(cast, screen.scenarioId, screen.title)}
        />
      )
    case 'weapon':
      if (!character) return modeSelect
      return (
        <WeaponSelect
          character={character}
          title={screen.title}
          onBack={back}
          onShop={() => go({ name: 'shop', id: character.id })}
          busy={roomBusy}
          problem={roomProblem}
          onStart={(weapon) => {
            if (!screen.room) return startPlay({ mode: 'solo', scenarioId: screen.scenarioId, title: screen.title, weapon })
            void enterRoom(character, screen.room, screen.scenarioId, screen.title, weapon)
          }}
        />
      )
    case 'session': {
      // 끝났거나 포기한 판으로 방문 기록을 따라 돌아온 경우
      if (!character?.play) return modeSelect
      const { play } = character
      const crew = crewOf(character)
      const roomOn = play.mode === 'party' && !crew ? loadRoomCode() : null
      const rememberPlay = (playId: string) => {
        const players = crew?.map(({ character: one }) => one.id) ?? [character.id]
        updateRoster({ ...roster, characters: roster.characters.map((c) => (players.includes(c.id) && c.play ? { ...c, play: { ...c.play, playId } } : c)) })
      }
      // 룰북을 열고 닫을 때 뒤의 모험 화면이 움직이지 않게 go 대신 쓴다.
      const read = (topic?: string) => {
        const next: Screen = { name: 'session', rules: { topic } }
        history.pushState(next, '')
        setScreen(next)
      }
      return (
        <>
          {roomOn ? (
            <RoomScreen
              key={roomOn}
              code={roomOn}
              character={character}
              play={play}
              onPlayId={rememberPlay}
              onBack={back}
              onRulebook={() => read()}
              onEnd={finishPlay}
              onLeft={(cost) => { leftRoom(character.id, cost); replace({ name: 'mode' }) }}
            />
          ) : (
            <Session
              character={character}
              play={play}
              crew={crew?.map(({ character: one }) => one)}
              onStart={() => (crew ? startParty(play.scenarioId, crew) : startSolo(play.scenarioId, play.weapon, character))}
              onPlayId={rememberPlay}
              onBack={back}
              onRulebook={() => read()}
              onEnd={finishPlay}
            />
          )}
          {screen.rules && (
            <RulebookOver
              topic={screen.rules.topic}
              extra={extraTopics}
              onTopic={read}
              onNext={(topic) => {
                const next: Screen = { name: 'session', rules: { topic } }
                history.replaceState(next, '')
                setScreen(next)
              }}
              onBack={back}
            />
          )}
        </>
      )
    }
    case 'result': {
      const { result } = screen
      const saved = roster.characters.find((c) => c.id === result.characterId)
      const mate = result.members && practiceMates().find(({ id }) => id === result.characterId)
      const played = saved ?? mate
      // 지운 캐릭터의 결과로 방문 기록을 따라 돌아온 경우
      if (!played) return modeSelect
      return (
        <Result
          character={played}
          result={result}
          crew={result.members && <PartyResult result={result} onPick={(id) => showMember(result, id)} />}
          unsaved={!saved}
          onReveal={(secretId) => revealSecret(result, secretId)}
          onGrow={() => go({ name: 'grow', id: played.id })}
          onShop={() => go({ name: 'shop', id: played.id })}
          onDone={() => replace({ name: 'mode' })}
        />
      )
    }
  }
}
