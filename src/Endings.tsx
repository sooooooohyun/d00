import type { Character } from './characters.ts'
import EndingList from './EndingList.tsx'
import { endingSlots } from './endingSlots.ts'
import { lockOf } from './play.ts'
import ScreenHead from './ScreenHead.tsx'
import { useScenarios } from './useScenarios.ts'
import './screens.css'

type Props = { character: Character; onBack: () => void }

export default function Endings({ character, onBack }: Props) {
  const { scenarios, error, retry } = useScenarios(character)

  return (
    <main className="app">
      <ScreenHead title="엔딩 모음" onBack={onBack} note={character.name} />
      <div className="stack">
        <p>캐릭터마다 따로 모아요. 처음 보는 엔딩에서만 경험치를 받아요.</p>
        {!scenarios && !error && <p role="status">불러오는 중…</p>}
        {error && (
          <>
            <p role="alert">{error}</p>
            <button type="button" onClick={retry}>다시 불러오기</button>
          </>
        )}
        {scenarios?.filter((one) => lockOf(one, character) === null).map(({ id, title, endings, badEndings }) => (
          <section key={id} className="box" aria-label={title}>
            <h2>{title}</h2>
            <EndingList {...endingSlots(character.endings[id] ?? [], endings, badEndings)} />
          </section>
        ))}
      </div>
    </main>
  )
}
