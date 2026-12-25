type Props = {
  title: string
  /** 책에 든 모험의 수 */
  count: number
  /** 안에 새 의뢰가 있는지 */
  hasNew: boolean
  /** 새로 열려서 미끄러져 들어오는지 */
  arriving: boolean
  open: boolean
  onToggle: () => void
}

/** 시나리오를 담은 책. 누르면 표지가 넘어가며 펼쳐진다. */
export default function Book({ title, count, hasNew, arriving, open, onToggle }: Props) {
  return (
    <button type="button" className={arriving ? 'book arriving' : 'book'} aria-expanded={open} onClick={onToggle}>
      <span className="book-pages">
        <span><strong>{title}</strong></span>
        <span>{open && <small>덮기</small>}</span>
      </span>
      <span className="book-cover" aria-hidden={open}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2.5l8.5 7v5L12 21.5 3.5 14.5v-5zM12 2.5L7 13.5l5 2.5 5-2.5zM3.5 14.5L7 13.5M20.5 14.5L17 13.5M12 16v5.5" />
        </svg>
        <strong>{title}</strong>
        <small>모험 {count}편</small>
      </span>
      {hasNew && !open && <span role="img" className="quest-mark" aria-label="새 의뢰 있음">!</span>}
    </button>
  )
}
