// 서버 호출은 모두 이 파일을 거친다. 배포한 웹에서는 api/game.ts가 키를 붙여 Apps Script로 넘긴다.

type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } }

export class ApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export async function callApi<T>(
  action: string,
  payload: Record<string, unknown> = {},
  /** 화면이 닫히는 중에도 요청이 끝까지 가게 한다. 본문이 64KB를 넘으면 브라우저가 거절해서 쓰지 않는다. */
  keepalive = false,
): Promise<T> {
  // 개발할 때는 이 컴퓨터에서 도는 backend를 쓴다. (vite.config.ts)
  const url = import.meta.env.DEV ? '/local-api' : '/api/game'

  let body: ApiResponse<T>
  try {
    const text = JSON.stringify({ ...payload, action })
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: text,
      keepalive: keepalive && text.length < 30000,
    })
    body = (await response.json()) as ApiResponse<T>
  } catch {
    throw new ApiError('NETWORK', '서버와 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  }

  if (!body.ok) {
    throw new ApiError(body.error.code, body.error.message)
  }
  return body.data
}
