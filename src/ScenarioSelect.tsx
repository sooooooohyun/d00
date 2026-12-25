import { useEffect, useState, type CSSProperties } from 'react'
import { bondsOf, faceOf } from './bonds.ts'
import Book from './Book.tsx'
import { books } from './books.ts'
import type { Character, Mode } from './characters.ts'
import { endingSlots } from './endingSlots.ts'
import { lockOf, type Scenario } from './play.ts'
import { markArrived, newQuests } from './quests.ts'
import { scenarios as samples } from './sampleScenarios.ts'
import Icon from './Icon.tsx'
import NpcFace from './NpcFace.tsx'
import ScreenHead from './ScreenHead.tsx'
import { useScenarios } from './useScenarios.ts'
import './screens.css'

type Props = {
  /** practice는 혼자서 여럿을 조종하는 파티 */
  mode: Mode | 'practice'
  character?: Character
  onBack: () => void
  onPick: (scenario: Scenario) => void
  /** 펼친 책의 제목. 펼친 것은 방문 기록에 남아서 뒤로 가면 덮인다. */
  open?: string
  onOpen: (title: string) => void
  /** 고를 것이 하나뿐일 때. 고르는 화면을 건너뛴다. */
  onOnly: (scenario: Scenario) => void
  onPeople: () => void
}

export default function ScenarioSelect({ mode, character, onBack, onPick, open, onOpen, onOnly, onPeople }: Props) {
  const server = useScenarios(character, mode === 'practice')
  // 임시: 함께 하기는 아직 서버에 없어서 예시 목록을 보여 준다.
  const party = mode === 'party'
  // 아직 열리지 않은 시나리오는 있다는 것도 알리지 않는다. 서버가 거르지만 예전 서버는 모두 보낸다.
  const scenarios = party ? samples : server.scenarios?.filter((one) => lockOf(one, character) === null)

  // 책을 방금 눌러서 펼쳤을 때만 쭈르륵 나온다. 다른 화면에서 돌아왔을 때는 펼쳐진 채로 있다.
  const [pouring, setPouring] = useState(false)

  const only = mode === 'solo' && scenarios?.length === 1 ? scenarios[0] : null
  useEffect(() => {
    if (only) onOnly(only)
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [only?.id])

  // 책은 혼자 즐기기에만 있다. 펼치면 그 책만 보인다.
  const shelf = mode === 'solo' && !only
    ? books.map(({ title, ids }) => ({ title, inside: scenarios?.filter(({ id }) => ids.includes(id)) ?? [] })).filter(({ inside }) => inside.length > 0)
    : []
  const opened = shelf.find(({ title }) => title === open)
  const outside = scenarios?.filter((one) => !shelf.some(({ inside }) => inside.includes(one))) ?? []

  const bonds = mode === 'solo' && !only ? bondsOf(character) : []

  function toggleBook(title: string) {
    setPouring(!opened)
    if (opened) onBack()
    else onOpen(title)
  }

  return (
    <main className="app">
      <ScreenHead title="시나리오 선택" onBack={onBack} note={notes[mode]} />
      {party && <p className="temp-note">임시 목록이에요. 무엇을 골라도 같은 예시 대화가 열려요.</p>}
      <div className="stack">
        {(only || !scenarios && !server.error) && <p role="status">시나리오를 불러오는 중…</p>}
        {!scenarios && server.error && (
          <>
            <p role="alert">{server.error}</p>
            <button type="button" onClick={server.retry}>다시 불러오기</button>
          </>
        )}
        {scenarios && bonds.length > 0 && (
          <button type="button" className="people-link" onClick={onPeople}>
            <span className="people-faces">
              {bonds.slice(0, 3).map((bond) => <NpcFace key={bond.id} name={bond.name} face={faceOf(bond)} />)}
            </span>
            <strong>인물</strong>
            <Icon name="next" />
          </button>
        )}
        {shelf.length > 0 && (
          <div className="bookshelf">
            {(opened ? [opened] : shelf).map(({ title, inside }) => {
              const { fresh, arriving } = newQuests(character, inside)
              return (
                <Book
                  key={title}
                  title={title}
                  count={inside.length}
                  hasNew={fresh.length > 0}
                  arriving={arriving.length === inside.length}
                  open={opened !== undefined}
                  onToggle={() => toggleBook(title)}
                />
              )
            })}
          </div>
        )}
        {opened && <ScenarioCards key={opened.title} scenarios={opened.inside} party={party} character={character} pouring={pouring} onPick={onPick} />}
        {!only && !opened && outside.length > 0 && <ScenarioCards scenarios={outside} party={party} character={character} onPick={onPick} />}
      </div>
    </main>
  )
}

const notes = { solo: '혼자 즐기기', party: '함께 하기', practice: '혼자서 해 보기' }

type CardsProps = {
  scenarios: Scenario[]
  party: boolean
  character?: Character
  /** 위에서부터 쭈르륵 나오는지 */
  pouring?: boolean
  onPick: (scenario: Scenario) => void
}

function ScenarioCards({ scenarios, party, character, pouring = false, onPick }: CardsProps) {
  // 들어온 것으로 적은 뒤에도 이번 화면에서는 끝까지 움직이게 처음 값을 갖고 있는다.
  const [{ fresh, arriving }] = useState(() => newQuests(party ? undefined : character, scenarios))
  const characterId = character?.id

  useEffect(() => {
    if (characterId && arriving.length) markArrived(characterId, arriving)
  }, [characterId, arriving])

  return scenarios.map((scenario, i) => {
    const order = arriving.indexOf(scenario.id)
    const { count, star } = endingSlots(party ? [] : character?.endings[scenario.id] ?? [], scenario.endings, scenario.badEndings)
    return (
      <button
        key={scenario.id}
        type="button"
        className={order >= 0 ? 'choice arriving' : pouring ? 'choice pouring' : 'choice'}
        style={{ '--order': order >= 0 ? order : i } as CSSProperties}
        onClick={() => onPick(scenario)}
      >
        {fresh.includes(scenario.id) && <span role="img" className="quest-mark" aria-label="새 의뢰">!</span>}
        {star && (
          <span role="img" className={star === 'all' ? 'ending-star golden' : 'ending-star'} aria-label={star === 'all' ? '배드 엔딩을 뺀 엔딩을 모두 봄' : '진엔딩을 봄'}>
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" /></svg>
          </span>
        )}
        <strong>{scenario.title}</strong>
        <span>{scenario.intro}</span>
        <span>
          {scenario.players && `${scenario.players.min}~${scenario.players.max}명 · `}난이도{' '}
          <span role="img" className="stars" aria-label={`별 3개 중 ${scenario.stars}개`}>
            {'★'.repeat(scenario.stars)}{'☆'.repeat(3 - scenario.stars)}
          </span>
          {!party && ` · 엔딩 ${count} 발견`}
        </span>
      </button>
    )
  })
}
