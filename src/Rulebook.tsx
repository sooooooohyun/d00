import { useEffect, useRef, useState, type ReactNode } from 'react'
import Icon from './Icon.tsx'
import { topics as basicTopics, type Block, type Topic } from './rulebook.ts'
import ScreenHead from './ScreenHead.tsx'
import './rulebook.css'

type Props = {
  /** 읽고 있는 주제. 없으면 주제를 고르는 화면이다. */
  topic?: string
  onTopic: (title: string) => void
  /** 다음 주제로 넘긴다. 뒤로 가면 주제를 고르는 화면이 나온다. */
  onNext: (title: string) => void
  onBack: () => void
  /** 열린 사람에게만 맨 아래에 붙는 주제. 열린 뒤 처음 보는 동안은 ‘새로’가 붙는다. */
  extra?: Topic[]
}

const SEEN = 'rulebook-seen'

function seenTopics(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '[]') as string[]
  } catch {
    return []
  }
}

export default function Rulebook({ topic, onTopic, onNext, onBack, extra = [] }: Props) {
  const topics = [...basicTopics, ...extra]
  const [seen, setSeen] = useState(seenTopics)
  const isNew = (title: string) => extra.some((one) => one.title === title) && !seen.includes(title)
  // 열어 본 주제는 ‘새로’를 뗀다.
  function markSeen(title: string) {
    if (!isNew(title)) return
    const next = [...seen, title]
    setSeen(next)
    try {
      localStorage.setItem(SEEN, JSON.stringify(next))
    } catch {
      // 저장하지 못하면 다음에도 ‘새로’가 보일 뿐이다.
    }
  }
  const order = topics.findIndex(({ title }) => title === topic)
  const opened = topics[order]
  const next = topics[order + 1]

  if (!opened) {
    return (
      <main className="app rulebook">
        <ScreenHead title="룰북" onBack={onBack} />
        <p>궁금한 주제를 골라 읽어 보세요.</p>
        <nav className="topics" aria-label="주제">
          {topics.map(({ title, icon, about }) => (
            <button key={title} type="button" onClick={() => { markSeen(title); onTopic(title) }}>
              <Icon name={icon} />
              <strong>{title}{isNew(title) && <span className="tag good">새로</span>}</strong>
              <small>{about}</small>
            </button>
          ))}
        </nav>
      </main>
    )
  }

  return (
    <main className="app rulebook">
      <ScreenHead title={opened.title} onBack={onBack} backLabel="주제 고르기" />
      <p>{opened.about}</p>
      {opened.sections.map(({ title, blocks }) => (
        <section key={title}>
          <h2>{title}</h2>
          {blocks.map((block, i) => <Content key={i} {...block} />)}
        </section>
      ))}
      {next && (
        <button type="button" className="next-topic" onClick={() => { markSeen(next.title); onNext(next.title) }}>
          <span><small>다음 주제</small> <strong>{next.title}</strong></span>
          <Icon name="next" />
        </button>
      )}
    </main>
  )
}

/** 모험하는 화면 위에 겹쳐 여는 룰북. 아래의 모험은 그대로 있다. */
export function RulebookOver(props: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  // 최신 브라우저의 scrollTo는 Promise를 돌려주므로 중괄호로 감싸 정리 함수로 쓰이지 않게 한다.
  useEffect(() => { ref.current?.showModal() }, [])
  useEffect(() => { ref.current?.scrollTo(0, 0) }, [props.topic])

  return (
    <dialog ref={ref} className="rulebook-over" aria-label="룰북" onCancel={(e) => { e.preventDefault(); props.onBack() }}>
      <Rulebook {...props} />
    </dialog>
  )
}

function Content(block: Block) {
  if (block.kind === 'list') return <ul>{block.items.map((item) => <li key={item}>{bold(item)}</li>)}</ul>
  if (block.kind === 'example') return <blockquote>{bold(block.text)}</blockquote>
  if (block.kind === 'text') return <p>{bold(block.text)}</p>

  const [head, ...rows] = block.rows
  return (
    <table>
      <thead><tr>{head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
      <tbody>
        {rows.map(([first, ...cells]) => (
          <tr key={first}>
            <th scope="row">{first}</th>
            {cells.map((cell, i) => <td key={i}>{bold(cell)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function bold(text: string): ReactNode[] {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
}
