type Props = {
  name: string
  job?: string
  /** 상반신이 들어갈 큰 네모 자리. 없으면 동그란 얼굴 자리다. */
  bust?: boolean
}

/** 캐릭터 그림 자리. 그림이 생기기 전까지 이름 첫 글자를 보여 준다. 그림은 여기에만 넣으면 모든 화면에 나온다. */
export default function Face({ name, job, bust = false }: Props) {
  return <span className={bust ? 'face bust' : 'face'} data-job={job} aria-hidden="true">{name[0]}</span>
}
