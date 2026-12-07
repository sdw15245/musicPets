# Frontend

## 역할

MusicPets의 로그인·음악 분석·결과 공유·추천 아티스트·커뮤니티 화면을 제공한다.

## 현재 상태

- React 19 + Vite 8 + TypeScript
- SEED Design + Tailwind CSS v4
- API 상태는 React Query, 브라우저 상태는 Zustand, 외부 입력 검증은 Zod(`zod/mini`: 쓰는 검증만 번들에 들어가도록 함수형 API를 쓴다. 예: `z.optional(z.string())`, `.check(z.minLength(1))`, `z.pipe(schema, z.transform(...))`)
- HTTP 요청은 `src/shared/api/http.ts`의 fetch 클라이언트를 쓴다. 일반 API는 `client.ts`의 `api`(Bearer 토큰, 401 시 한 번 refresh 후 재시도, 세션이 바뀐 응답은 버림), 쿠키가 필요한 세션 요청은 `session.ts`만 보낸다.
- 커뮤니티 게시물·댓글·공감은 서버 API를 사용한다.
- Access 토큰은 Zustand 메모리에만 보관하고 새로고침 시 HttpOnly refresh 쿠키로 복구한다. 인증 토큰을 localStorage·sessionStorage·URL에 보관하지 않는다. 인증 수단이 아닌 CSRF 토큰만 탭의 sessionStorage에 두어, 새로고침 때 `/api/auth/csrf`를 거치지 않고 바로 refresh를 요청한다. 토큰이 거부되면(`CSRF_INVALID`) 새로 받아 한 번 다시 시도한다.

## 구조 원칙

- `src/features/`: landing, auth, analysis, result, community, history, notifications, profile, mypage 기능별 화면·훅·스키마. `library/`에는 이전 링크를 위한 종료 안내 화면만 남긴다.
- `src/shared/`: API 클라이언트, 공통 UI, 캐릭터 데이터와 도감 상태.
- `src/styles/base.css`: 초기화·공통 레이아웃·공통 텍스트 스타일.
- `src/styles/theme.css`: 색상·간격·타이포그래피 변수. 브랜드 색은 잉크(검정)이고, SEED의 brand·neutral-weak 토큰을 여기서 한 번만 덮어쓴다.
- `src/styles/pet-themes.css`: 펫별 무대(`--pet-stage-*`)와 포인트 색(`--pet-accent`). 요소에 `data-pet="<slug>"`를 붙이면 안쪽이 그 펫의 색을 쓴다.
- `src/features/*/*.css`: 기능별 스타일과 반응형 규칙.
- `src/shared/components/taste-preview.css`: 랜딩의 음악 펫 결과 미리보기.

767px 이하에서는 홈의 펫 이미지를 첫 화면에 크게 보여주고 그 아래에 분석 또는 저장된 결과로 가는 버튼을 둔다. 예시 펫은 좌우로 쓸거나 오른쪽 아래의 이전·재생·다음 버튼으로 넘긴다. 직접 고르면 자동 전환이 멈춘다. 별도 시작 화면이나 대기 시간은 없다.

모바일 결과에서는 펫 이름과 매칭 점수를 사진 하단에 표시한다. 최근 결과에서는 날짜·분석 기간을 사진 위에, 지난 기록에서는 기간을 사진 아래에 표시한다. 공유 미리보기와 다운로드는 같은 1080×1350 PNG를 사용한다. 위에는 펫과 매칭 점수, 아래에는 상위 장르 최대 세 개와 저장된 취향 해설 최대 다섯 줄이 들어간다.

모바일의 주요 화면에서는 `AppHeader`가 홈·내 취향·커뮤니티·마이 탭을 하단에 표시한다. 로그인 화면에는 탭을 표시하지 않는다. 게시글과 분석 기록 상세 화면의 뒤로 가기는 이전 화면으로 돌아가고, 직접 링크로 들어오면 해당 목록을 연다. 하단 고정 요소의 위치는 `--mp-tab-space`로 탭과 기기 안전 영역을 함께 확보한다. 768px부터는 기존 상단 메뉴와 두 칸 홈을 사용한다.

`shared/characters.json`의 `description`은 홈과 분석 결과, 공유 이미지에 쓰는 짧은 소개다. `story`는 펫의 대사로 시작하고 빈 줄 뒤에 일화를 쓴다. 도감과 결과의 펫 이야기에서 줄바꿈을 유지한다. 백엔드도 이 내용을 취향 해설에 참고하므로 펫의 습관과 사용자의 실제 행동을 구분한다.

펫 이미지는 `shared/characters.json`의 1024px PNG(`imageUrl`, 백엔드 응답용)를 화면에 그대로 쓰지 않는다. `src/shared/characters.ts`가 `src/assets/characters/`의 WebP 사본으로 바꿔 `imageUrl`(640px)과 `thumbUrl`(192px, 96 CSS px 이하의 아바타·썸네일용)을 제공한다. 원본을 바꾸거나 펫을 추가하면 `frontend/`에서 `python scripts/optimize-character-images.py`(Pillow 필요)로 사본을 다시 만든다. 스키마와 Node에서 도는 테스트는 번들러 기능이 없는 `src/shared/characterCatalog.ts`를 쓴다.

펫 이미지는 각자 스튜디오 배경(위가 어둡고 바닥이 밝은 세로 그라데이션) 위에 렌더링되어 있다. 그래서 화면은 무채색으로 두고, 펫이 나오는 큰 면(랜딩 미리보기, 결과 요약, 도감·만난 펫 카드, 공유 이미지)은 그 배경에서 추출한 무대 그라데이션(`.pet-stage`)을 깔고 이미지(`.pet-photo`)의 가장자리를 흐려 배경과 이어지게 한다. 파스텔 단색 위에 이미지 상자를 올리지 않는다. 장르 막대·매칭 점수처럼 그 펫의 데이터는 `--pet-accent`로 칠한다. 랜딩 히어로는 미리보기가 지금 보여주는 펫을 바깥 면(`.music-hero-surface`)에도 `data-pet`으로 넘겨, 뒤 배경 빛과 장르 배지(`HeroGenreChips`)가 그 펫의 색을 따른다. 카드에 있는 대표 장르만 순서대로 최대 세 개 표시한다. SEED Badge의 Weak 스타일에 펫 색을 섞은 불투명한 배경과 이퀄라이저 아이콘을 적용한다. 표시 순서는 리토, 멜로, 루바, 코다, 리프다. 배지는 768~1023px에서 카드 위에 한 줄로 표시한다. 1024px 이상에서는 터치 기기를 포함해 카드 옆에 배치하고 캐러셀이 자동 전환될 때 배지마다 6~8초 주기로 작은 타원(가로 2~4px, 세로 8px)을 따라 움직이고 이퀄라이저 막대 높이도 조금씩 바뀐다. 일시정지하거나 펫을 직접 고르면 움직임도 멈추며, 동작 줄이기 설정을 따른다. 미리보기의 장르 막대는 표시된 비율 그대로의 길이로 그린다. `shared/characters.json`의 `color`는 무대 중간색과 같게 두어 작은 아바타 배경에 쓴다. 펫 이미지를 바꾸면 `pet-themes.css`의 무대 색도 다시 추출한다. 아직 만나지 않은 펫은 무대째 흑백(`grayscale`)으로 보여주며 이야기는 잠근다. 화면 문구에는 전체 펫 수를 적지 않는다. Spotify 로고는 출처 표시로만 쓰고 "에서 듣기" 같은 문장 일부로 붙이지 않는다. 헤더와 알림 목록의 읽지 않음 표시는 `--mp-unread` 색을 함께 쓴다.

`community.css`는 선택자마다 규칙을 한 번만 두고, 화면 폭 기준은 1150px(좁은 데스크톱)과 767px(휴대폰) 두 가지만 쓴다. 다른 기능 CSS에는 아직 1100·1023·960·880·560·479·359px 기준이 남아 있고, 넓은 화면 전용 기준은 랜딩 장르 배지의 측면 배치(1024px 이상)과 결과 요약의 두 칸 배치(1200px 이상)뿐이다. 그러니 새로 만드는 규칙은 767px 기준을 우선 쓴다. 본문 글꼴 Pretendard는 `index.html`에서 버전을 고정한 링크(`pretendard@v1.3.9`)로 불러온다.

기능 전용 타입을 다른 화면이나 임시 테스트 폴더에 두지 않는다. 같은 파일에 속한 스타일을 수정하며, 개편 때마다 별도 덮어쓰기 CSS를 추가하지 않는다. `main.tsx`는 SEED 컴포넌트 스타일 이후 제품 스타일을 불러온다.

## 실행·검증

```powershell
npm ci
npm run dev
npm run build
npm run lint
npm run test:e2e -- --workers=2
npm run test:e2e:preview -- --workers=2
```

Playwright는 설치된 Google Chrome을 사용하며 5178 포트에서 외부 API를 모킹한다. 실제 OAuth와 플레이리스트 저장은 별도 연동 검증이 필요하다.

브랜드 글꼴 `public/fonts/DNFBitBitv2.otf`(1.8 MB)는 네오플 라이선스상 수정·서브셋할 수 없다. 헤더·푸터 로고는 이 글꼴로 조판한 윤곽선을 `BrandLogo.tsx`에 SVG로 넣어 화면마다 글꼴을 받지 않으며, 원본 글꼴은 공유 이미지를 만들 때만 불러온다. 로고 문구를 바꾸면 윤곽선을 다시 추출한다. 화면 제목은 `RouteTitle.tsx`에서 경로별로 정하고, 링크 미리보기용 `og:` 태그는 `index.html`에 절대 주소로 둔다. 글·댓글·알림 시각은 `src/shared/dates.ts`의 `activityTime`(일주일 안은 "3분 전" 같은 상대 시간)으로 표시하고, 정확한 시각은 `title`로 보여준다. 분석 기록 날짜는 기존 `historyFormat.ts`를 쓴다.

`test:e2e:preview`는 실제 배포용 빌드를 대상으로 같은 테스트를 실행한다. `build`는 초기 JavaScript 합계가 gzip 150 kB 이하이고, 개별 JavaScript 파일이 500 kB 이하인지도 확인한다. 첫 다운로드에는 랜딩 화면만 들어간다. 분석·결과·커뮤니티·마이페이지·로그인·OAuth 콜백 화면은 방문할 때 불러오며, 다운로드 중에는 로딩 상태와 실패 시 새로고침 안내를 제공한다. 분석·결과 화면(`src/routeModules.ts`)은 전환을 기다리지 않도록 미리 받는다: 랜딩·헤더의 해당 링크에 포인터나 포커스가 닿을 때, 저장된 결과가 있는 랜딩의 유휴 시간, 분석이 진행되는 동안. 랜딩의 펫 상세 다이얼로그와 헤더의 프로필 메뉴도 처음 쓸 때 불러온다. 공유 이미지 생성 코드는 공유창을 열 때 동적으로 불러온다. 로딩 중에도 창을 닫을 수 있으며, 코드 다운로드 또는 이미지 생성 실패 시 다시 만들기를 제공한다.

개발 서버 주소는 `http://127.0.0.1:5173`이다. 로컬 인증 설정은 [루트 README](../README.md#로컬-인증키-설정)를 참고한다.

분석 캐시는 로그인 세션별, 커뮤니티 기록·도감은 사용자 ID별로 분리한다. 커뮤니티 글·댓글은 보는 사람(`guest` 또는 사용자 ID, `useViewer`)별로 캐시한다. 로그인 상태였던 탭은 세션 확인이 끝날 때까지 글 목록 요청을 미루고, 그 밖의 경우 게스트 목록을 먼저 보여준 뒤 로그인이 확인되면 같은 목록을 자리표시로 둔 채 다시 받는다. 게스트로 확인된 세션은 `sessionId`를 바꾸지 않는다. 브라우저 기록 분리에 사용하는 JWT subject는 인증 검증을 대신하지 않는다.

모바일 커뮤니티에서는 하단 탭 위에 ‘한 곡 올리기’ 버튼을 하나만 표시한다. 펫 필터는 왼쪽에, 정렬과 검색은 오른쪽에 둔다. 선택한 필터에는 밑줄을 긋고 검색을 열면 입력란이 아래에 펼쳐진다. 인기순 검색 결과가 비면 ‘검색어 지우기’와 ‘최신순으로 보기’를 제공한다. 전자는 정렬과 펫 필터를 유지하고 후자는 검색어와 펫 필터를 유지한다.

커뮤니티 글은 문장을 먼저, 곡은 가벼운 행(앨범아트·곡명·아티스트·Spotify 로고)으로 보여준다. Spotify 플레이어(iframe)는 "듣기"를 눌렀을 때만 불러온다. 운영 빌드(`vite.config.ts`)는 `index.html`에 API 주소(`src/shared/api/origins.ts`) preconnect를 넣고, `vercel.json`은 해시된 `/assets/*`를 1년간 캐시하며 그 경로는 SPA로 rewrite하지 않는다.
