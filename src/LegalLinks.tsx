import { PRIVACY_URL, TERMS_URL } from './legal.ts'

/** 개인정보처리방침과 이용약관 링크. 새 창에서 열린다. */
export default function LegalLinks() {
  return (
    <small className="legal-links">
      <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">개인정보처리방침</a>
      {' · '}
      <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">이용약관</a>
    </small>
  )
}
