import { useEffect, useRef, useState } from 'react'
import { prefersStill } from './diceFeel.ts'
import HandoutText from './HandoutText.tsx'

/** 앞면을 알아볼 만큼 보인 뒤 뒤집는다(밀리초). */
const LOOK = 900

type Props = { title: string; front: string; back: string; onOpen: () => void }

/** 이야기 속에서 핸드아웃이 스스로 뒤집힌다. 앞면이 잠깐 보였다가 반 바퀴 돌아 뒷면이 나온다. */
export default function FlipCard({ title, front, back, onOpen }: Props) {
  const paper = useRef<HTMLDivElement>(null)
  const [turned, setTurned] = useState(prefersStill)

  useEffect(() => {
    if (turned) return
    let away: Animation | undefined
    const timer = setTimeout(() => {
      away = paper.current?.animate(
        [{ transform: 'perspective(900px) rotateY(0deg)' }, { transform: 'perspective(900px) rotateY(89deg)', filter: 'brightness(0.8)' }],
        { duration: 260, easing: 'ease-in', fill: 'forwards' },
      )
      // 도중에 카드가 사라지면 그대로 둔다.
      void away?.finished.then(() => { setTurned(true) }, () => {})
    }, LOOK)
    return () => { clearTimeout(timer); away?.cancel() }
  }, [turned])

  // 옆으로 선 채로 글을 바꾸고 마저 돈다.
  useEffect(() => {
    if (!turned || prefersStill()) return
    paper.current?.animate(
      [{ transform: 'perspective(900px) rotateY(-89deg)', filter: 'brightness(0.8)' }, { transform: 'perspective(900px) rotateY(0deg)' }],
      { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
    )
  }, [turned])

  return (
    <button type="button" className="flip-card" onClick={onOpen} aria-label={`${title}이 뒤집혔다. 핸드아웃에서 보기`}>
      <strong>{title}</strong>
      <div className="handout-text" ref={paper} data-back={turned}>
        <HandoutText text={turned ? back : front} />
      </div>
    </button>
  )
}
