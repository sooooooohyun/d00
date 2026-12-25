import { useState, type SubmitEvent } from 'react'
import type { Character } from './characters.ts'
import Face from './Face.tsx'
import * as sample from './sampleLobby.ts'
import { scenarios } from './sampleScenarios.ts'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

const MIN_PLAYERS = 2
const MAX_PLAYERS = 4
const ME = '나'

type Vote = '가능' | '어려움'

type Props = {
  code: string
  scenarioId: string
  isHost: boolean
  character?: Character
  onLeave: () => void
  onStart: (title: string) => void
}

export default function Lobby({ code, scenarioId, isHost, character, onLeave, onStart }: Props) {
  const [copyResult, setCopyResult] = useState('')
  const [chats, setChats] = useState(sample.firstChats)
  const [chatText, setChatText] = useState('')
  const [nextAt, setNextAt] = useState(isHost ? '' : sample.proposedAt)
  const [timeInput, setTimeInput] = useState('')
  const [myVote, setMyVote] = useState<Vote | null>(null)

  const scenario = scenarios.find((item) => item.id === scenarioId)
  const me = { nickname: ME, character: character?.name ?? '-', job: character?.job ?? '-' }
  // 방장이 맨 앞에 온다.
  const members = isHost ? [me, ...sample.friends] : [...sample.friends, me]

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
      setCopyResult('복사했어요.')
    } catch {
      setCopyResult('복사하지 못했어요. 코드를 직접 알려 주세요.')
    }
  }

  function sendChat(event: SubmitEvent) {
    event.preventDefault()
    const text = chatText.trim()
    if (!text) return
    setChats([...chats, { id: chats.length + 1, nickname: ME, text }])
    setChatText('')
  }

  function proposeTime(event: SubmitEvent) {
    event.preventDefault()
    if (timeInput) setNextAt(timeInput)
  }

  function voteOf(nickname: string, index: number) {
    // 시간을 제안한 방장은 가능한 것으로 본다.
    if (index === 0) return '가능'
    return (nickname === ME && myVote) || '아직'
  }

  return (
    <main className="app">
      <ScreenHead title="대기실" onBack={onLeave} backLabel="나가기" note={isHost ? '내가 방장' : ''} />
      <p className="temp-note">임시 예시예요. 친구와 대화는 진짜가 아니에요.</p>
      <div className="stack">
        <div className="box">
          <div className="row">
            <div>
              <small>방 코드</small>
              <strong className="room-code">{code}</strong>
            </div>
            <button type="button" onClick={copyCode}>코드 복사</button>
          </div>
          <p role="status">{copyResult}</p>
          <p>시나리오: {scenario?.title} {scenario && <span className="stars">{'★'.repeat(scenario.stars)}</span>}</p>
        </div>

        <section className="box" aria-label="참가자">
          <h2>참가자 {members.length}/{MAX_PLAYERS}</h2>
          <ul className="plain-list members">
            {members.map((member, i) => (
              <li key={member.nickname}>
                <Face name={member.character} job={member.job} />
                <div>
                  <strong>{member.nickname}</strong>{i === 0 && <span className="tag">방장</span>}
                  <small>{member.character} · {member.job}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="box" aria-label="대화">
          <h2>대화</h2>
          <ul className="plain-list lobby-chat">
            {chats.map((chat) => (
              <li key={chat.id}><strong>{chat.nickname}</strong> {chat.text}</li>
            ))}
          </ul>
          <form className="input-row" onSubmit={sendChat}>
            <input
              aria-label="대화"
              placeholder="친구에게 말하기"
              maxLength={200}
              autoComplete="off"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
            />
            <button type="submit" disabled={!chatText.trim()}>보내기</button>
          </form>
        </section>

        <section className="box" aria-label="다음 모임">
          <h2>다음 모임</h2>
          {nextAt ? (
            <>
              <strong>{formatTime(nextAt)}</strong>
              <ul className="plain-list">
                {members.map((member, i) => (
                  <li key={member.nickname}>{member.nickname}: {voteOf(member.nickname, i)}</li>
                ))}
              </ul>
            </>
          ) : (
            <p>오늘 다 못 끝낼 것 같으면 다음 시간을 정해 두세요.</p>
          )}
          {isHost ? (
            <form className="input-row" onSubmit={proposeTime}>
              <input
                type="datetime-local"
                aria-label="다음에 모일 시간"
                value={timeInput}
                onChange={(e) => setTimeInput(e.target.value)}
              />
              <button type="submit" disabled={!timeInput}>{nextAt ? '바꾸기' : '제안'}</button>
            </form>
          ) : (
            <div className="two">
              {(['가능', '어려움'] as const).map((vote) => (
                <button key={vote} type="button" aria-pressed={myVote === vote} onClick={() => setMyVote(vote)}>
                  {vote}
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="bottom-bar">
          {isHost ? (
            <button type="button" className="primary" disabled={members.length < MIN_PLAYERS} onClick={() => onStart(scenario?.title ?? '')}>
              {members.length < MIN_PLAYERS ? '두 명부터 시작할 수 있어요' : '시작하기'}
            </button>
          ) : (
            <p>방장이 시작하면 함께 들어가요.</p>
          )}
        </div>
      </div>
    </main>
  )
}

function formatTime(value: string) {
  return new Date(value).toLocaleString('ko-KR', {
    month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit',
  })
}
