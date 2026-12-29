// 구글 로그인 버튼. 구글이 주는 로그인 표(ID 토큰)만 받고, 서버가 구글에 물어 확인한다. (backend/auth.js)
// 클라이언트 ID는 공개되는 값이다. 비밀번호(secret)는 쓰지 않는다.

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '623819702547-akntqn397vljq1prch1pd9otn5509con.apps.googleusercontent.com'

type Gis = {
  accounts: { id: {
    initialize: (options: { client_id: string; callback: (answer: { credential?: string }) => void; auto_select?: boolean; cancel_on_tap_outside?: boolean }) => void
    renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
  } }
}

let loading: Promise<Gis> | null = null

/** 구글의 로그인 도구를 한 번만 불러온다. 못 불러오면 오류로 알린다. */
function loadGoogle(): Promise<Gis> {
  const ready = (window as unknown as { google?: Gis }).google
  if (ready) return Promise.resolve(ready)
  loading ??= new Promise<Gis>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => resolve((window as unknown as { google: Gis }).google)
    script.onerror = () => { loading = null; script.remove(); reject(new Error('구글 로그인을 불러오지 못했어요. 인터넷을 확인하고 다시 열어 주세요.')) }
    document.head.append(script)
  })
  return loading
}

/** 부모 칸에 ‘Google로 로그인’ 버튼을 그린다. 누르면 구글 창이 뜨고, 끝나면 로그인 표를 onToken에 준다. */
export async function showGoogleButton(parent: HTMLElement, onToken: (idToken: string) => void, dark: boolean) {
  const google = await loadGoogle()
  google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, auto_select: false, callback: ({ credential }) => { if (credential) onToken(credential) } })
  parent.replaceChildren()
  google.accounts.id.renderButton(parent, { type: 'standard', theme: dark ? 'filled_black' : 'outline', size: 'large', text: 'signin_with', shape: 'pill', logo_alignment: 'left', locale: 'ko', width: Math.min(320, parent.clientWidth || 320) })
}
