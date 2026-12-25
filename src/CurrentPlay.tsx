import { useState } from 'react'
import type { Character } from './characters.ts'
import './screens.css'

type Props = { character: Character; onContinue: () => void; onGiveUp: () => void }

/** 참여 중인 모험의 이어 하기와 포기하기. 상자 안에 넣어 쓴다. */
export default function CurrentPlay({ character, onContinue, onGiveUp }: Props) {
  const [asking, setAsking] = useState(false)
  const [leaving, setLeaving] = useState(false)

  return (
    <>
      <strong>‘{character.play?.title}’ 참여 중</strong>
      {asking ? (
        <>
          <p>
            포기하면 이번 모험은 여기서 끝나고, 이번 경험치는 못 받아요.
            {character.wealth > 0 && ' 골드를 많이 썼으면 재력이 깎여요.'} 나쁜 일을 했으면 평판이 떨어져요.
            {character.play?.mode === 'party' && ' 함께 간 캐릭터도 모두 포기해요.'} 정말 포기할까요?
          </p>
          <div className="two">
            <button type="button" disabled={leaving} onClick={() => setAsking(false)}>취소</button>
            <button type="button" className="danger" disabled={leaving} onClick={() => { setLeaving(true); onGiveUp() }}>
              {leaving ? '포기하는 중…' : '포기'}
            </button>
          </div>
        </>
      ) : (
        <div className="two">
          <button type="button" className="primary" onClick={onContinue}>이어 하기</button>
          <button type="button" onClick={() => setAsking(true)}>포기하고 나가기</button>
        </div>
      )}
    </>
  )
}
