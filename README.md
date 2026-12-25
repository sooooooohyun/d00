# 화면 (React + TypeScript)

Node.js 20.19 이상(20 버전) 또는 22.12 이상이 필요하다. 이 폴더(`frontend`)에서 실행한다.

```
npm install
npm run dev
```

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 화면 열기 (http://localhost:5173) |
| `npm run build` | 타입 검사 뒤 배포용 파일 만들기 |
| `npm run preview` | 배포용 화면 확인. PWA는 여기서 확인한다 |
| `npm run lint` | 코드 검사 |

- `src/theme.css`: 색, 글꼴, 모서리, 간격
- `src/base.css`: 버튼, 입력 칸, 얼굴 자리의 기본 모양
- `src/Face.tsx`: 캐릭터 그림이 들어갈 자리
- `src/api.ts`: 서버 호출
- `api/game.ts`: Vercel에서 도는 중간 창구. 키를 붙여 Apps Script로 넘긴다
- `.env.example`: 복사해 `.env.local`로 만들고 Client ID를 채운다
- `public/`의 아이콘은 임시 그림이다
