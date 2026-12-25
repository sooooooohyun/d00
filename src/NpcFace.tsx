// src/assets/npc에 이름과 같은 그림을 넣으면 그 인물의 얼굴이 된다. 예: 에밀.png
const files = import.meta.glob<string>('./assets/npc/*.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' })

// 맥에서 만든 한글 파일 이름은 자모가 풀려 있을 수 있어 맞춘다.
const pictures = new Map(Object.entries(files).map(([path, url]) => [path.split('/').at(-1)!.replace(/\.\w+$/, '').normalize('NFC'), url]))

/** 주점 주인 아주머니. 틀어 올린 머리, 걷어붙인 소매, 둥근 앞치마에 한 손에는 잔, 한 손에는 행주를 들었다. */
const innkeeper = (
  <>
    <circle cx="20" cy="4.6" r="3.4" />
    <ellipse cx="20" cy="12.6" rx="7.6" ry="7.2" />
    <path className="cut" d="M12.8 11.2c3.400-.4 5.8-1.900 7-4.400 1.6 2.5 4 4 7.400 4.400M17.6 15.900c1.5 1.3 3.3 1.3 4.8 0" />
    <path d="M7.5 42C6 33 8 21.5 20 21.5S34 33 32.5 42z" />
    <path className="arm" d="M10.5 28.5L7 31l1-6M29.5 28.5L33 31l-1-6" />
    <path className="cut" d="M14.5 22.5l1.5 5.5M25.5 22.5L24 28M13 42c-1.5-8 .5-14 7-14s8.5 6 7 14M5 28.2l5 .8M35 28.2l-5 .8" />
    <path d="M28.5 15h6.5v8.5h-6.5zM4 17.5c2-1.5 5-1.5 7.5 0L10.8 24c-1.3-1-2.3 1-3.6 0s-2.2.8-3.2 0z" />
    <path className="handle" d="M35 17h2v4h-2" />
    <path className="cut" d="M28.5 17.3H35M6.8 18.5l-.3 3M9 18.5v3" />
  </>
)

/** 여러 곳에서 돌려쓰는 얼굴. 이름을 알기 전에도 뒤에도 같은 그림이다. */
export type SharedFace = 'innkeeper'

type Props = {
  name: string
  /** 잠깐 나오는 인물. 그림 대신 실루엣만 보인다. */
  extra?: boolean
  face?: SharedFace
}

/** NPC의 얼굴 자리. 그림이 없는 주요 인물은 이름 첫 글자를 보여 준다. */
export default function NpcFace({ name, extra = false, face }: Props) {
  const picture = extra ? undefined : pictures.get(name.normalize('NFC'))
  return (
    <span className="face npc" aria-hidden="true">
      {face === 'innkeeper' ? <svg viewBox="0 0 40 40" fill="currentColor">{innkeeper}</svg> : extra ? (
        <svg viewBox="0 0 40 40" fill="currentColor">
          <circle cx="20" cy="16" r="7.5" />
          <path d="M4 42c0-10 7-15.5 16-15.5S36 32 36 42z" />
        </svg>
      ) : picture ? <img src={picture} alt="" /> : name[0]}
    </span>
  )
}
