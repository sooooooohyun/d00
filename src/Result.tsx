import { useState, type ReactNode } from 'react'
import type { Character } from './characters.ts'
import EndingList from './EndingList.tsx'
import { endingSlots, isTrueEnding } from './endingSlots.ts'
import Face from './Face.tsx'
import FameBox from './FameBox.tsx'
import { forgingsOf } from './forge.ts'
import { titleOf } from './growth.ts'
import Person from './Person.tsx'
import SkillIntro from './SkillIntro.tsx'
import type { PlayResult } from './playResult.ts'
import { rumorOf, startGold, totalsOf } from './rules.ts'
import type { Entry } from './sampleSession.ts'
import './screens.css'

type Props = {
  character: Character
  result: PlayResult
  /** 여럿을 조종했으면 누구의 결과인지 고르는 줄 */
  crew?: ReactNode
  /** 연습용 동료라 저장하지 않는 결과 */
  unsaved?: boolean
  onReveal: (secretId: number) => void
  onGrow: () => void
  onShop: () => void
  onDone: () => void
}

export default function Result({ character, result, crew, unsaved = false, onReveal, onGrow, onShop, onDone }: Props) {
  const { over, party, secrets, seenEndings, title } = result
  const { badEndings, bonds, ending, endings, exp, feats = [], forge, grown, gold, isNew, loss, renown, reputation, treasures = [], wealth } = over
  const golden = isTrueEnding(ending)
  const gmSecrets = over.secrets ?? []
  const { skills } = totalsOf(character)
  // 스킬 만들기가 처음 열린 결과에서만, 캐릭터마다 한 번 알린다.
  const introKey = `skill-intro:${character.id}`
  const [intro, setIntro] = useState(() => Boolean(over.skillMaking) && !seenIntro(introKey))
  const closeIntro = () => { markIntro(introKey); setIntro(false) }

  return (
    <main className="app">
      {intro && <SkillIntro onGrow={() => { closeIntro(); onGrow() }} onClose={closeIntro} />}
      {party && !crew && <p className="temp-note">임시 결과예요. 함께 하기는 아직 예시 화면이에요.</p>}
      <div className="stack">
        {crew}
        <div className={golden ? 'box result-head golden' : 'box result-head'} data-kind={ending.kind}>
          <Face name={character.name} job={character.job} bust />
          <p><span className="tag">{golden ? '진엔딩' : `${ending.kind} 엔딩`}</span>{isNew && <span className="tag good">처음 봄</span>}</p>
          <h1>{ending.name}</h1>
          <p>{title}</p>
          <p>{character.name} · {character.race} · {character.job} · {titleOf(character)}</p>
          {unsaved && <p>연습용 동료라서 결과를 저장하지 않아요.</p>}
        </div>

        <section className="box" aria-label="받은 경험치">
          <h2>받은 경험치 <span className="value">{exp}</span></h2>
          {!isNew && <p>이미 본 엔딩이라 경험치가 없어요.</p>}
          {isNew && ending.kind === '배드' && <p>배드 엔딩에는 경험치가 없어요.</p>}
          {feats.length > 0 && (
            <ul aria-label="활약">
              {feats.map((feat, i) => <li key={i}><span className="tag good">활약 +1</span> {feat}</li>)}
            </ul>
          )}
          {loss > 0 && <p>쓰러져서 안 쓴 경험치의 10%를 잃었어요. -{loss}</p>}
        </section>

        {gold && wealth && (
          <section className="box" aria-label="골드와 재력">
            <h2>재력 <span className="value">{wealth.after}</span></h2>
            <p>남은 골드 {gold.left} (시작할 때 {gold.start}). 골드는 다음 모험으로 이어지지 않아요.</p>
            {wealth.gain > 0 && <p>이번 모험으로 재력 +{wealth.gain}</p>}
            {wealth.loss > 0 && <p>골드를 많이 써서 재력 -{wealth.loss}</p>}
            {wealth.before === wealth.after && wealth.gain === 0 && <p>재력은 그대로예요.</p>}
            <p>다음 모험은 {startGold(character.wealth)}골드로 시작해요.</p>
            {!unsaved && forge && forgingsOf(character).length > 0 && <p>가진 무기를 다시 강화할 수 있어요.</p>}
            {!unsaved && <button type="button" onClick={onShop}>대장간</button>}
          </section>
        )}

        {reputation && reputation.change !== 0 && (
          <section className="box" aria-label="평판">
            <h2>평판 <span className="value">{reputation.after}</span></h2>
            <p>
              이번 모험으로 {reputation.change > 0 && '+'}{reputation.change}. 지금 소문: {rumorOf(reputation.after)}
            </p>
          </section>
        )}

        {renown && renown.gain.good + renown.gain.bad > 0 && <FameBox fame={renown} gained={renown} />}

        {bonds && bonds.gains.length > 0 && (
          <section className="box" aria-label="호감도">
            <h2>호감도</h2>
            <ul className="people">
              {bonds.gains.map((gain) => <Person key={gain.id} {...gain} />)}
            </ul>
          </section>
        )}

        {treasures.length > 0 && (
          <section className="box" aria-label="찾은 보물">
            <h2>찾은 보물 <span className="value">{treasures.length}</span></h2>
            <ul>
              {treasures.map(({ name }, i) => <li key={i}>{name}</li>)}
            </ul>
          </section>
        )}

        {(!party || crew) && (
          <section className="box" aria-label="엔딩 모음">
            <h2>엔딩 모음</h2>
            <EndingList {...endingSlots(seenEndings ?? [ending], endings.length, badEndings)} current={ending.name} />
          </section>
        )}

        <section className="box" aria-label="대성공 성장">
          <h2>대성공 성장</h2>
          {grown.length === 0 && <p>이번 판에는 없어요.</p>}
          <ul>
            {grown.map((name) => (
              <li key={name}><strong>{name} +1</strong> (지금 {skills[name]})</li>
            ))}
          </ul>
        </section>

        {!unsaved && (
          <section className="box" aria-label="기능치 올리기">
            <h2>기능치 올리기</h2>
            <p>남은 경험치 {character.exp}</p>
            <button type="button" onClick={onGrow}>성장하기</button>
          </section>
        )}

        {secrets.length + gmSecrets.length > 0 && (
          <section className="box" aria-label="숨긴 주사위">
            <h2>숨긴 주사위</h2>
            {gmSecrets.map(({ what, text, result }, i) => (
              <div key={i}>
                <p><strong>GM</strong> · {what}</p>
                <p>{text}, {result}</p>
              </div>
            ))}
            {secrets.map((dice) => (
              <SecretRow key={dice.id} dice={dice} onReveal={() => onReveal(dice.id)} />
            ))}
          </section>
        )}

        <button type="button" className="primary" onClick={onDone}>끝내기</button>
      </div>
    </main>
  )
}

function SecretRow({ dice, onReveal }: { dice: Entry; onReveal: () => void }) {
  const [asking, setAsking] = useState(false)

  if (!dice.text) return <p><strong>{dice.speaker}</strong> · 숨긴 주사위가 있었어요.</p>
  return (
    <div className="stack">
      <div>
        <p><strong>{dice.speaker}</strong> · {dice.secret ? '나만 보임' : '모두에게 공개함'}</p>
        <p>▶ {dice.declared}</p>
        <p>{dice.text}, {dice.result}</p>
      </div>
      {dice.secret && !asking && <button type="button" onClick={() => setAsking(true)}>까 보기</button>}
      {dice.secret && asking && (
        <>
          <p>모두에게 공개되고 다시 숨길 수 없어요. 공개할까요?</p>
          <div className="two">
            <button type="button" onClick={() => setAsking(false)}>취소</button>
            <button type="button" className="danger" onClick={onReveal}>공개</button>
          </div>
        </>
      )}
    </div>
  )
}

function seenIntro(key: string) {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function markIntro(key: string) {
  try {
    localStorage.setItem(key, '1')
  } catch {
    // 저장하지 못하면 다음에 한 번 더 보일 뿐이다.
  }
}
