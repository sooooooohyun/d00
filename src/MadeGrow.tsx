import { useState } from 'react'
import { ApiError } from './api.ts'
import type { Character } from './characters.ts'
import Icon from './Icon.tsx'
import { addMade, makeOne, type MadeBook } from './made.ts'

type Props = { character: Character; book: MadeBook; onChange: (character: Character) => void }

/** 성장 화면의 스킬 만들기. 이름, 설명, 값, 못 만드는 까닭은 모두 서버가 준 것이다. */
export default function MadeGrow({ character, book, onChange }: Props) {
  const [names, setNames] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const count = character.made?.length ?? 0

  async function make(kind: string) {
    if (busy) return
    setBusy(kind)
    setNote('')
    try {
      const done = await makeOne(character, kind, (names[kind] ?? '').trim())
      onChange(addMade(character, done))
      setNote(`‘${done.skill.name}’ 스킬을 만들었어요.`)
      setNames({ ...names, [kind]: '' })
    } catch (error) {
      setNote(error instanceof ApiError || error instanceof Error ? error.message : '만들지 못했어요.')
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="stack" aria-label="스킬 만들기">
      <h2>스킬 만들기</h2>
      <p>경험치를 써서 두 기능을 합친 스킬을 만들어요. 지금 {count}/{book.max}개를 만들었어요.</p>
      {book.made.length > 0 && (
        <ul className="skill-list made-list" aria-label="만든 스킬">
          {book.made.map(({ kind, name, base, effect, rule }, i) => (
            <li key={`${kind}${i}`}>
              <div>
                <strong>{name}</strong>
                {name !== base && <small>{base}</small>}
                <small>{effect}</small>
                <small>{rule}</small>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ul className="skill-list grow-list" aria-label="만들 수 있는 스킬">
        {book.kinds.map(({ kind, name, base, main, sub, effect, rule, hard, values, why }) => (
          <li key={kind}>
            <div>
              <strong>{hard && <Icon name="lock" />}{name}</strong>
              <small>{main} {values.main} + {sub} {values.sub}</small>
              <small>{effect}</small>
              <small>{rule}</small>
              {why && <small className="made-why">{why}</small>}
              {!why && (
                <input
                  aria-label={`${base} 이름 짓기, 비우면 처음 이름`}
                  placeholder="이름 짓기 (선택)"
                  maxLength={book.nameMax}
                  value={names[kind] ?? ''}
                  onChange={(e) => setNames({ ...names, [kind]: e.target.value })}
                />
              )}
            </div>
            <button
              type="button"
              className="grow"
              aria-label={`${name} 만들기, 경험치 ${book.cost}`}
              disabled={Boolean(why) || character.exp < book.cost || busy !== ''}
              onClick={() => void make(kind)}
            >
              {busy === kind ? '…' : '만들기'}
              <small>경험치 {book.cost}</small>
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite">{note}</p>
    </section>
  )
}
