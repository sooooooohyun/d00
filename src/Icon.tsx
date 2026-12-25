import { icons, type IconName } from './icons.ts'

/** 선으로 그린 작은 그림. 뜻은 옆의 글이나 버튼의 aria-label이 알려 준다. */
export default function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  )
}
