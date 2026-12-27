import { useEffect, useRef } from 'react'

type Props = { onGrow: () => void; onClose: () => void }

/** 스킬 만들기가 처음 열린 결과에서만 한 번 뜨는 안내. 뒤를 어둡게 하고 카드를 밝게 비춘다. */
export default function SkillIntro({ onGrow, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])

  return (
    <dialog
      ref={dialog}
      className="skill-intro"
      aria-label="새로 열린 것"
      onCancel={(event) => { event.preventDefault(); onClose() }}
    >
      <div className="skill-intro-card">
        <span className="tag good">새로 열렸어요</span>
        <h2>스킬 만들기</h2>
        <p>이제 두 기능을 합쳐 나만의 스킬을 만들 수 있어요. 경험치를 써서 성장 화면에서 만들어요.</p>
        <div className="two">
          <button type="button" onClick={onClose}>나중에</button>
          <button type="button" className="primary" onClick={onGrow}>성장 화면으로</button>
        </div>
      </div>
    </dialog>
  )
}
