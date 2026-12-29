import ReportTerms from './ReportTerms.tsx'

type Props = {
  /** 제미나이 칸을 보일지(켤 수 있는 만 18세 이상이고 서버가 켜 두었을 때) */
  showGemini: boolean
  notice: string[]
  gemini: boolean
  report: boolean
  disabled?: boolean
  onGemini: (checked: boolean) => void
  onReport: (checked: boolean) => void
}

/** 제미나이와 이상해요 동의 칸. 가입 화면과 내 계정의 켜는 창이 같이 쓴다. 둘 다 처음에는 체크되어 있지 않다. */
export default function ConsentPair({ showGemini, notice, gemini, report, disabled, onGemini, onReport }: Props) {
  return (
    <>
      {showGemini && (
        <div className="box">
          <strong>제미나이 (선택)</strong>
          {notice.map((line) => <p key={line}>{line}</p>)}
          <label>
            <input type="checkbox" checked={gemini} disabled={disabled} onChange={(event) => { onGemini(event.target.checked); if (event.target.checked) onReport(true) }} /> 위 안내를 읽었고 제미나이를 켜는 것에 동의해요
          </label>
          <small>제미나이를 켜면 ‘이상해요’ 보내기 동의도 함께 체크돼요. 보내 준 기록을 보고 GM을 고치기 때문이에요.</small>
        </div>
      )}
      <div className="box">
        <strong>‘이상해요’ 보내기 (선택)</strong>
        <ReportTerms />
        <label>
          <input type="checkbox" checked={report} disabled={disabled} onChange={(event) => { onReport(event.target.checked); if (!event.target.checked) onGemini(false) }} /> 위 내용에 동의해요
        </label>
        {showGemini && <small>끄면 제미나이도 함께 꺼져요.</small>}
        <small>체크하지 않아도 가입하고 게임을 끝까지 할 수 있어요.</small>
      </div>
    </>
  )
}
