/** 이상해요를 보낼 때 무엇이 가고 어디에 쓰이는지. 가입 화면, 내 계정, 처음 누를 때의 창이 같은 글을 쓴다. */
export default function ReportTerms() {
  return (
    <ul className="report-terms">
      <li>동의해도 대화가 저절로 가지는 않아요. 이상해요 버튼을 눌렀을 때만, 그 말이 갈 거예요.</li>
      <li>고른 GM의 말, 내가 한 말, 앞 대화 5줄과 뒤 대화 4줄, 장면 이름이 가요. 캐릭터 이름은 <span style={{ whiteSpace: 'nowrap' }}>○○로</span> 바뀌고 계정과 닉네임은 안 가요.</li>
      <li>GM을 고치고 학습시키는 데 써요.</li>
      <li>보낸 글은 누가 보냈는지 적어 두지 않아서 탈퇴해도 남아요.</li>
      <li>이름 같은 개인정보는 적지 마세요.</li>
    </ul>
  )
}
