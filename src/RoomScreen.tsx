import { useCallback, useEffect, useRef, useState, type ComponentProps, type SubmitEvent } from 'react'
import Face from './Face.tsx'
import { ApiError } from './api.ts'
import type { QuitCost } from './play.ts'
import { chatRoom, getRoom, isSame, leaveRoom, startRoom, type RoomView } from './room.ts'
import ScreenHead from './ScreenHead.tsx'
import Session from './Session.tsx'
import './screens.css'

/** 대기실에서 새 소식을 물어보는 간격 */
const LOBBY_POLL_MS = 3000

type Props = Omit<ComponentProps<typeof Session>, 'room' | 'onStart' | 'crew' | 'onBack'> & {
  code: string
  onBack: () => void
  /** 방을 나갔거나 방이 없어졌다. 도중에 나갔으면 잃는 것(cost)이 온다. */
  onLeft: (cost: Omit<QuitCost, 'members'> | null) => void
}

/** 방에 들어가 있는 동안의 화면. 시작하기 전에는 대기실이고, 시작하면 모험 화면이다. */
export default function RoomScreen({ code, onBack, onLeft, ...session }: Props) {
  const [view, setView] = useState<RoomView | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const verRef = useRef<number | undefined>(undefined)
  const playing = view !== null && view.status !== 'lobby'

  const gone = useCallback((error: unknown) => {
    // 방이 닫혔거나 내가 나간 방이면 이 화면에서 나간다.
    if (error instanceof ApiError && ['NO_ROOM', 'NOT_IN_ROOM'].includes(error.code)) { onLeft(null); return true }
    return false
  }, [onLeft])

  useEffect(() => {
    if (playing) return
    let current = true
    let timer = 0
    async function look() {
      try {
        const got = await getRoom(code, verRef.current === undefined ? undefined : { ver: verRef.current, seq: 0 })
        if (!current) return
        if (isSame(got)) setView((old) => old && { ...old, members: got.members })
        else { verRef.current = got.ver; setView(got) }
        setProblem('')
      } catch (error) {
        if (current && !gone(error)) setProblem((error as Error).message)
      }
      // 화면이 가려져 있으면 천천히 묻는다.
      if (current) timer = window.setTimeout(look, document.hidden ? LOBBY_POLL_MS * 5 : LOBBY_POLL_MS)
    }
    void look()
    return () => { current = false; window.clearTimeout(timer) }
  }, [code, playing, gone])

  async function run<T>(work: () => Promise<T>): Promise<T | null> {
    setBusy(true)
    setProblem('')
    try {
      return await work()
    } catch (error) {
      if (!gone(error)) setProblem((error as Error).message)
      return null
    } finally {
      setBusy(false)
    }
  }

  async function leave() {
    const left = await run(() => leaveRoom(code))
    if (left) onLeft(left.cost)
  }

  if (playing) {
    return (
      <Session
        {...session}
        room={{ code, onLeave: leave }}
        onStart={async () => {
          const got = await getRoom(code)
          if (isSame(got) || !got.play) throw new ApiError('NO_PLAY', '판을 불러오지 못했어요.')
          return got.play
        }}
        onBack={onBack}
      />
    )
  }

  return (
    <Lobby
      view={view}
      busy={busy}
      problem={problem}
      onBack={onBack}
      onLeave={() => void leave()}
      onStart={() => void run(() => startRoom(code)).then((started) => { if (started) { verRef.current = started.ver; setView(started) } })}
      onChat={async (text) => {
        const sent = await run(() => chatRoom(code, text))
        if (sent) { verRef.current = sent.ver; setView(sent) }
        return sent !== null
      }}
    />
  )
}

type LobbyProps = {
  view: RoomView | null
  busy: boolean
  problem: string
  onBack: () => void
  onLeave: () => void
  onStart: () => void
  onChat: (text: string) => Promise<boolean>
}

function Lobby({ view, busy, problem, onBack, onLeave, onStart, onChat }: LobbyProps) {
  const [copyResult, setCopyResult] = useState('')
  const [chatText, setChatText] = useState('')

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(view?.code ?? '')
      setCopyResult('복사했어요.')
    } catch {
      setCopyResult('복사하지 못했어요. 코드를 직접 알려 주세요.')
    }
  }

  async function sendChat(event: SubmitEvent) {
    event.preventDefault()
    const text = chatText.trim()
    if (!text) return
    setChatText('')
    if (!(await onChat(text))) setChatText((now) => now || text)
  }

  const members = view?.members ?? []
  const min = view?.players.min ?? 2
  const max = view?.players.max ?? 4

  return (
    <main className="app">
      <ScreenHead title="대기실" onBack={onBack} note={view?.host ? '내가 방장' : ''} />
      <div className="stack">
        {!view && !problem && <p role="status">방에 들어가는 중…</p>}
        {problem && <p role="alert" className="field-problem">{problem}</p>}
        {view && (
          <>
            <div className="box">
              <div className="row">
                <div>
                  <small>방 코드</small>
                  <strong className="room-code">{view.code}</strong>
                </div>
                <button type="button" onClick={() => void copyCode()}>코드 복사</button>
              </div>
              <p role="status">{copyResult}</p>
              <p>시나리오: {view.title}</p>
              <p><small>친구는 ‘함께 하기’에서 이 코드를 넣고 들어와요. 닉네임과 캐릭터만 서로 보여요.</small></p>
            </div>

            <section className="box" aria-label="참가자">
              <h2>참가자 {members.length}/{max}</h2>
              <ul className="plain-list members">
                {members.map((member) => (
                  <li key={`${member.nickname}#${member.tag}`}>
                    <Face name={member.character.name} job={member.character.job} />
                    <div>
                      <strong>{member.nickname}</strong><small>#{member.tag}</small>
                      {member.host && <span className="tag">방장</span>}
                      {member.me && <span className="tag">나</span>}
                      <small>{member.character.name} · {member.character.race} {member.character.job}</small>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="box" aria-label="대화">
              <h2>대화</h2>
              <ul className="plain-list lobby-chat">
                {view.chat.length === 0 && <li><small>아직 아무 말도 없어요.</small></li>}
                {view.chat.map((chat) => (
                  <li key={chat.n}><strong>{chat.who}</strong> {chat.text}</li>
                ))}
              </ul>
              <form className="input-row" onSubmit={(event) => void sendChat(event)}>
                <input
                  aria-label="대화"
                  placeholder="친구에게 말하기"
                  maxLength={200}
                  autoComplete="off"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                />
                <button type="submit" disabled={!chatText.trim() || busy}>보내기</button>
              </form>
              <p><small>대화는 이 방 사람에게만 보이고, 방이 닫히면 사라져요.</small></p>
            </section>

            <div className="bottom-bar">
              {view.host ? (
                <button type="button" className="primary" disabled={busy || members.length < min} onClick={onStart}>
                  {members.length < min ? `${min}명부터 시작할 수 있어요` : '시작하기'}
                </button>
              ) : (
                <p>방장이 시작하면 함께 들어가요.</p>
              )}
              <button type="button" disabled={busy} onClick={onLeave}>방에서 나가기</button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
