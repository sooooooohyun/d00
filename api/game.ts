// Vercel에서 도는 중간 창구. 브라우저의 요청에 키를 붙여 Apps Script로 넘긴다.
// 키가 브라우저로 나가지 않게 VITE_를 붙이지 않은 환경 변수만 쓴다.

const fail = (code: string, message: string) => Response.json({ ok: false, error: { code, message } })

export async function POST(request: Request): Promise<Response> {
  const url = process.env.APPS_SCRIPT_URL
  const accessKey = process.env.API_ACCESS_KEY
  if (!url || !accessKey) return fail('NO_API_URL', '서버 주소나 키가 아직 설정되지 않았어요.')

  let body: unknown
  try {
    body = JSON.parse(await request.text())
  } catch {
    body = null
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('BAD_REQUEST', '알 수 없는 요청이에요.')

  // PC에서 모은 기록을 시트로 옮기는 요청이다. 브라우저에서는 받지 않는다.
  if ('action' in body && body.action === 'keepReports') return fail('BAD_REQUEST', '알 수 없는 요청이에요.')

  try {
    const answer = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, accessKey }),
    })
    // Apps Script가 멈추면 JSON 대신 HTML이 온다. 그대로 넘기지 않는다.
    return Response.json(await answer.json(), { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('NETWORK', '서버와 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  }
}
