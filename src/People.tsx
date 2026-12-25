import { useState } from 'react'
import { bondsOf, searchBonds } from './bonds.ts'
import type { Character } from './characters.ts'
import Person from './Person.tsx'
import ScreenHead from './ScreenHead.tsx'
import './screens.css'

type Props = { character: Character; onBack: () => void }

/** 이름을 알게 된 주요 인물과 호감도 */
export default function People({ character, onBack }: Props) {
  const [words, setWords] = useState('')
  const bonds = bondsOf(character)
  const found = searchBonds(bonds, words)

  return (
    <main className="app">
      <ScreenHead title="인물" onBack={onBack} note={character.name} />
      <div className="stack">
        <input type="search" aria-label="인물 이름으로 찾기" placeholder="이름으로 찾기" value={words} onChange={(e) => setWords(e.target.value)} />
        {found.length > 0 && (
          <ul className="people">
            {found.map((bond) => <Person key={bond.id} {...bond} />)}
          </ul>
        )}
        <p role="status" className="people-none">
          {bonds.length === 0 ? '아직 만난 인물이 없어요.' : found.length === 0 ? '찾는 인물이 없어요.' : ''}
        </p>
      </div>
    </main>
  )
}
