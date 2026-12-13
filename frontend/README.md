# Frontend

## 역할

MusicPets의 로그인·음악 분석·결과 공유·추천 아티스트·커뮤니티 화면을 제공한다.

## 현재 상태

- React 19 + Vite 8 + TypeScript
- SEED Design. 유틸리티 CSS 프레임워크는 쓰지 않는다(Tailwind는 `sr-only` 한 가지에만 쓰여 제거했다).
- API 상태는 React Query, 브라우저 상태는 Zustand, 외부 입력 검증은 Zod(`zod/mini`: 쓰는 검증만 번들에 들어가도록 함수형 API를 쓴다. 예: `z.optional(z.string())`, `.check(z.minLength(1))`, `z.pipe(schema, z.transform(...))`)
- HTTP 요청은 `src/shared/api/http.ts`의 fetch 클라이언트를 쓴다. 일반 API는 `client.ts`의 `api`(Bearer 토큰, 401 시 한 번 refresh 후 재시도, 세션이 바뀐 응답은 버림), 쿠키가 필요한 세션 요청은 `session.ts`만 보낸다.
- `api`에 `schema` 옵션을 넘기면 응답을 그 스키마로 파싱한 값을 돌려주고, 넘기지 않으면(삭제·읽음 처리처럼 본문이 필요 없는 요청) 아무것도 돌려주지 않는다. 모든 실패(HTTP·네트워크·스키마 불일치·세션 변경)는 `ApiError`로 바꿔 던진다. 훅에서 따로 try/catch로 `normalizeError`를 감싸지 않는다. 페이지 응답(`items`·`page`·`hasMore`)은 `pagination.ts`의 `pageSchema`와 `nextPage`를 쓴다.
- 공개 글과 댓글은 조회자에 따라 `own`과 `liked`가 달라져 캐시를 구분한다. 토큰이 없으면 게스트로 읽고, 유효하지 않은 Bearer 토큰에 대한 401은 일반 API와 같은 갱신 절차를 거친다.
- 게시글과 분석 기록 상세를 다시 조회해 404를 받으면 캐시에 이전 응답이 남아 있어도 본문과 관련 버튼을 숨긴다. 일시적인 조회 오류에는 이전 내용을 유지한다.
- 게시글은 `GET /api/posts`에 첫 요청 시 커서를 생략하고, 다음 요청에는 직전 응답의 `nextCursor`를 `cursor`로 전달한다. 마지막 응답은 `nextCursor: null`, `hasMore: false`다. 댓글과 알림은 페이지 번호를 쓴다. 기존 웹앱의 `page` 요청도 처리하는 서버를 먼저 배포한다.
- 기존 주소와 공유 링크의 `sort=popular`는 HOT 목록을 연다. 공감 10개를 처음 달성한 시점부터 7일 동안 최근 선정된 글부터 표시한다. 선정 여부와 순서는 서버가 결정하므로 화면은 현재 공감 수로 다시 거르거나 정렬하지 않는다. 커서는 새 형식인 선정 시각과 글 ID를 담은 문자열을 그대로 전달한다.
- 목록 끝에서 320px 이내로 접근하면 다음 묶음을 불러온다. 자동 로딩을 지원하지 않는 환경에서는 ‘음악 더 보기’를 누르면 된다. 실패한 경우 기존 글을 유지하고 해당 묶음만 다시 요청한다. 같은 글을 두 번 받으면 처음 등장한 카드만 표시한다.
- 글 상세에서 뒤로 가면 캐시에 있는 목록을 재사용한다. 위쪽 카드의 댓글이나 플레이어가 접혀 높이가 달라질 수 있어, `useFeedReturn`에서 같은 조회자와 방문 기록에 한해 읽던 카드의 화면 위치를 복원한다.
- 피드와 글 상세는 `usePostLike`로 같은 글의 공감 중복 요청을 막는다. 공감 저장 응답과 댓글 작성·삭제에 따른 개수 변화를 현재 조회자의 목록과 상세에 반영한다. 공감과 댓글 때문에 피드를 다시 정렬하지 않는다. 공감 저장 실패는 해당 글에 표시한다.
- 알림의 `comment`는 첫 댓글 조회의 `focus`로 보낸다. 답글과 수정은 해당 대화를 다시 읽는다. 새 원댓글 등록에 성공하면 `?comments=1`로 주소를 교체하고 최신 목록에서 작성한 댓글을 표시한다.
- 이름 저장과 새 분석 완료 시 `src/features/profile/profileCache.ts`가 내 프로필과 글·댓글 캐시를 갱신한다. 같은 펫·다른 펫 필터는 링크의 `pet`을 우선하고, 없으면 내 분석 펫을 쓴다. 비교 기준 펫은 API 요청과 캐시 키에 똑같이 들어간다.
- 피드 검색(`useFeedParams.ts`)은 입력한 검색어와 주소의 `q`에서 앞쪽의 공백과 `#`을 모두 제거하고 100자까지 사용한다. 제출한 검색어를 주소·조회·최근 검색어에 동일하게 적용하며, 주소가 바뀌는 사이에 입력한 다음 초안은 보존한다.
- 피드에서 위로 28px 스크롤하면 헤더 아래에 검색·정렬이 나타나며, 검색 입력과 정렬 메뉴 사용 중에는 계속 표시된다. PC와 태블릿에서는 피드를 읽는 동안 ‘나의 음악 펫’ 카드가 왼쪽 헤더 아래 12px에 머문다. 분석을 권하는 카드는 글과 함께 스크롤된다. 휴대폰에서는 하단 글쓰기 버튼을 사용한다. 최근 결과·분석 기록·만난 펫은 같은 제목 및 탭 레이아웃을 사용한다.
- Access 토큰은 Zustand 메모리에만 보관하고 새로고침 시 HttpOnly refresh 쿠키로 복구한다. 인증 토큰을 localStorage·sessionStorage·URL에 보관하지 않는다. 인증 수단이 아닌 CSRF 토큰만 탭의 sessionStorage에 두어, 새로고침 때 `/api/auth/csrf`를 거치지 않고 바로 refresh를 요청한다. 토큰이 거부되면(`CSRF_INVALID`) 새로 받아 한 번 다시 시도한다.

## 구조 원칙

- `src/features/`: landing, auth, analysis, result, community, history, notifications, profile, mypage 기능별 화면·훅·스키마. `library/`에는 이전 링크를 위한 종료 안내 화면만 남긴다.
- `src/shared/`: API 클라이언트, 공통 UI, 캐릭터 데이터와 도감 상태.
- `src/features/auth/viewHints.ts`: 홈과 헤더의 첫 화면을 복원할 때 쓰는 표시 정보를 탭별로 관리한다. 헤더는 회원 여부, 홈은 화면 종류와 계정 구분값을 별도로 저장한다. 각각 저장 후 30분이 지나면 세션 확인 중에도 만료된다. 로그인과 개인 데이터 조회는 서버가 확인한 세션을 따른다.
- `src/features/analysis/analysisQuery.ts`는 세션과 `/analyze` 방문 키로 새 분석 실행을 구분한다. 저장된 최신 결과는 세션별로 관리한다. 해설·추천 요청은 전체 분석 결과를 반환한다. 현재 분석 ID와 다르거나 완료된 항목을 대기 상태로 되돌리는 응답은 무시하며, 이때 기록도 다시 요청하지 않는다.
- `src/features/analysis/analysisNotices.ts`는 최신 결과와 기록의 `notices`를 유형별로 나눈다. `POPULARITY`는 대중성 영역에, 나머지는 개요에 표시한다. 이전 서버가 `warnings`만 보낼 때는 기존 문구로 분류한다. 백엔드는 과거 저장 기록을 읽을 때 유형을 복원하며 이전 프론트용 `warnings`도 함께 보낸다.
- `src/features/analysis/genreComparison.ts`: 결과와 취향 비교에서 장르 비중을 소수점 한 자리까지 반올림한 뒤 표시값끼리 빼서 증감(%p)을 계산한다. 결과는 비중순, 취향 비교는 변화량의 절댓값순으로 표시한다.
- `src/features/analysis/topGenres.ts`의 `topGenres`는 비중이 양수인 장르를 내림차순으로 고르고 동률이면 입력 순서를 유지한다. 분석 기록 요약과 펫 매칭 근거는 상위 2개, 홈 미리보기와 공유 이미지는 3개, 장르 분석은 5개까지 사용한다.
- `src/seed-design/ui/`: SEED CLI(`npx @seed-design/cli@latest add <id>`)로 받은 스니펫. 다시 설치할 때는 `ui/snackbar`의 데스크톱 너비 등 로컬 변경을 먼저 비교해 보존한다. `eslint.config.js`는 이 폴더에서만 빈 인터페이스·Fast Refresh 규칙을 끈다. 호환 여부는 `npx @seed-design/cli@latest compat`으로 확인한다. `ui/select`가 개발용 경고에 쓰는 `process.env.NODE_ENV`는 Vite가 개발·빌드 모두에서 값으로 바꾸므로, 브라우저 코드에 Node 타입을 넣지 않고 `src/seed-design/snippet-env.d.ts`에서 그 타입만 선언한다.
- `src/styles/reset.css`: 브라우저 초기화(Tailwind v4 preflight에서 가져옴)와 화면 낭독 전용 `.sr-only`. cascade layer(`base`, `utilities`) 안에 있어 SEED와 제품 스타일이 항상 이긴다.
- `src/styles/base.css`: `reset.css`를 불러오고, 공통 레이아웃·공통 텍스트 스타일을 둔다.
- `src/shared/motion.ts`: 동작 줄이기 설정(`prefersReducedMotion`, `scrollBehavior`)과 메뉴·창의 애니메이션이 끝나기를 기다리는 함수(`animationsSettled`, `afterAnimations`). 동작 줄이기 판정이나 애니메이션 대기를 새로 쓰지 말고 이 파일을 쓴다.
- `src/shared/useMobileViewport.ts`: 767px 이하인지 판정한다. SEED `useBreakpointValue`는 첫 구독 전까지 `base`를 돌려줘 데스크톱에서도 잠깐 휴대폰 화면이 그려지므로, 화면 폭으로 다른 UI를 그릴 때는 이 훅을 쓴다.
- 목록·상세를 불러오지 못했을 때는 `RequestErrorNotice`에 `retry={query}`를 넘겨 ‘다시 불러오기’ 버튼을 붙인다(문구는 `retryLabel`, 작은 버튼은 `retrySize="small"`). 다른 동작은 `action`으로 넘긴다.
- 화면 모듈을 받는 동안 보이는 `PagePending`은 커뮤니티·마이페이지에서 실제 화면과 같은 틀(`CommunityFrame`, `MyPageFrame`)을 그린다. 이 화면들의 제목이나 머리 부분을 바꿀 때는 틀 컴포넌트를 고친다.
- `src/styles/theme.css`: 색상·간격·타이포그래피 변수. 브랜드 색은 잉크(검정)이고, SEED의 brand·neutral-weak 토큰을 여기서 한 번만 덮어쓴다.
- `src/styles/pet-themes.css`: 펫별 무대(`--pet-stage-*`)와 포인트 색(`--pet-accent`). 요소에 `data-pet="<slug>"`를 붙이면 안쪽이 그 펫의 색을 쓴다.
- `src/features/*/*.css`: 기능별 스타일과 반응형 규칙.
- `src/shared/components/taste-preview.css`: 랜딩의 음악 펫 결과 미리보기.

767px 이하에서는 홈의 펫 이미지를 첫 화면에 크게 보여주고 그 아래에 분석 또는 저장된 결과로 가는 버튼을 둔다. 예시 펫은 좌우로 쓸거나 오른쪽 아래의 이전·다음 버튼으로 넘긴다. 자동 전환을 멈추거나 다시 시작하는 버튼은 오른쪽 위에 따로 둔다. 직접 고르면 자동 전환이 멈춘다. 별도 시작 화면이나 대기 시간은 없다.

모바일 결과에서는 펫 이름과 매칭 점수를 사진 하단에 표시한다. 최근 결과에서는 날짜·분석 기간을 사진 위에, 지난 기록에서는 기간을 사진 아래에 표시한다. 공유 미리보기와 다운로드는 같은 1080×1350 PNG를 사용한다. 위에는 펫과 매칭 점수, 아래에는 상위 장르 최대 세 개와 저장된 취향 해설 최대 다섯 줄이 들어간다. 공유 창은 SEED ResponsiveDialog로 구성해 768px 미만에서는 하단 시트, 768px 이상에서는 중앙 대화상자로 연다. 머리글의 닫기 버튼으로 닫고, 하단에는 ‘PNG 저장하기’와 (Web Share API가 파일 공유를 지원할 때만) ‘공유하기’를 ResponsivePair로 둔다. 분석 기록의 취향 비교는 이전 기록을 SEED Select(`seed-design/ui/select`)로 고른다. Select는 Field Label ‘이전 기록’을 쓰고, 최근 기록 타일도 같은 라벨 글꼴·간격과 같은 높이의 날짜 상자로 맞춘다. 분석 기록과 추천 아티스트는 SEED List 행으로 표시한다. 추천을 불러오는 동안에는 아티스트 행 모양의 Skeleton 세 개를 보여주고 사진이 없으면 IdentityPlaceholder를 쓴다. 장르가 여럿이면 SEED Accordion으로 설명을 동시에 펼쳐볼 수 있고, 한 개이면 기본 `<details>`를 쓴다. 기록을 누르면 지난 분석 결과가 열리고, 아티스트를 누르면 Spotify 아티스트 페이지가 열린다. 카드 안 목록은 List의 기본 여백만큼 바깥으로 넓혀(`.result-card-list`) 행 글자가 카드 제목과 맞는다.

모바일의 주요 화면에서는 `AppHeader`가 홈·내 취향·커뮤니티·마이 탭을 하단에 표시한다. 로그인 화면에는 탭을 표시하지 않는다. 게시글과 분석 기록 상세 화면의 뒤로 가기는 이전 화면으로 돌아가고, 직접 링크로 들어오면 해당 목록을 연다. 하단 고정 요소의 위치는 `--mp-tab-space`로 탭과 기기 안전 영역을 함께 확보한다. 768px부터는 기존 상단 메뉴와 두 칸 홈을 사용한다.

`shared/characters.json`의 `description`은 홈과 분석 결과, 공유 이미지에 쓰는 짧은 소개다. `story`는 펫의 대사로 시작하고 빈 줄 뒤에 일화를 쓴다. 도감과 결과의 펫 이야기에서 줄바꿈을 유지한다. 백엔드도 이 내용을 취향 해설에 참고하므로 펫의 습관과 사용자의 실제 행동을 구분한다.

펫 이미지는 `shared/characters.json`의 1024px PNG(`imageUrl`, 백엔드 응답용)를 화면에 그대로 쓰지 않는다. `src/shared/characters.ts`가 `src/assets/characters/`의 WebP 사본으로 바꿔 `imageUrl`(640px)과 `thumbUrl`(192px, 96 CSS px 이하의 아바타·썸네일용)을 제공한다. 원본을 바꾸거나 펫을 추가하면 `frontend/`에서 `python scripts/optimize-character-images.py`(Pillow 필요)로 사본을 다시 만든다. 스키마와 Node에서 도는 테스트는 번들러 기능이 없는 `src/shared/characterCatalog.ts`를 쓴다.

펫 이미지는 각자 스튜디오 배경(위가 어둡고 바닥이 밝은 세로 그라데이션) 위에 렌더링되어 있다. 그래서 화면은 무채색으로 두고, 펫이 나오는 큰 면(랜딩 미리보기, 결과 요약, 도감·만난 펫 카드, 공유 이미지)은 그 배경에서 추출한 무대 그라데이션(`.pet-stage`)을 깔고 이미지(`.pet-photo`)의 가장자리를 흐려 배경과 이어지게 한다. 파스텔 단색 위에 이미지 상자를 올리지 않는다. 장르 막대·매칭 점수처럼 그 펫의 데이터는 `--pet-accent`로 칠한다. 랜딩 히어로는 미리보기가 지금 보여주는 펫을 바깥 면(`.music-hero-surface`)에도 `data-pet`으로 넘겨, 뒤 배경 빛과 장르 배지(`HeroGenreChips`)가 그 펫의 색을 따른다. 카드 안에는 상위 장르를 최대 세 개 표시하고 바깥 배지에는 그중 상위 두 개만 표시한다. SEED Badge의 Weak 스타일을 바탕으로 글자와 이퀄라이저 아이콘에 펫 색을 쓴다. 배지 바탕에 펫 색을 섞으면 뒤 배경 빛과 같은 색이 되어 모양이 사라지므로, 바탕은 떠 있는 면(`--seed-color-bg-layer-floating`)으로 두고 펫 색 그림자를 더한다. 표시 순서는 리토, 멜로, 루바, 코다, 리프다. 배지는 768~1023px에서 카드 위에 한 줄로 표시한다. 1024px 이상에서는 터치 기기를 포함해 카드 옆에 배치하고 캐러셀이 자동 전환될 때 배지마다 6~8초 주기로 작은 타원(가로 2~4px, 세로 8px)을 따라 움직이고 이퀄라이저 막대 높이도 조금씩 바뀐다. 일시정지하거나 펫을 직접 고르면 움직임도 멈추며, 동작 줄이기 설정을 따른다. 미리보기의 장르 막대는 표시된 비율 그대로의 길이로 그린다. `shared/characters.json`의 `color`는 무대 중간색과 같게 두어 작은 아바타 배경에 쓴다. 펫 이미지를 바꾸면 `pet-themes.css`의 무대 색도 다시 추출한다. 아직 만나지 않은 펫은 무대째 흑백(`grayscale`)으로 보여주며 이야기는 잠근다. 화면 문구에는 전체 펫 수를 적지 않는다. Spotify 로고는 출처 표시로만 쓰고 "에서 듣기" 같은 문장 일부로 붙이지 않는다. 헤더와 알림 목록의 읽지 않음 표시는 SEED NotificationBadge의 `small` 크기를 사용한다.

`community.css`는 선택자마다 규칙을 한 번만 두고, 화면 폭 기준은 1150px(좁은 데스크톱)과 767px(휴대폰) 두 가지만 쓴다. 다른 기능 CSS에는 아직 1100·1023·960·880·560·479·359px 기준이 남아 있고, 넓은 화면 전용 기준은 랜딩 장르 배지의 측면 배치(1024px 이상)과 결과 요약의 두 칸 배치(1200px 이상)뿐이다. 그러니 새로 만드는 규칙은 767px 기준을 우선 쓴다. 본문 글꼴 Pretendard는 `index.html`에서 버전을 고정한 링크(`pretendard@v1.3.9`)로 불러온다. 이 글꼴이 늦게 도착하면 글자 위치가 몇 px 바뀌고 브라우저의 스크롤 고정(scroll anchoring)이 그 글자를 따라간다. 그래서 랜딩은 새로고침 전 스크롤 위치를 복원한 뒤 `document.fonts.ready`에서 한 번 더 맞춘다(그 사이 사용자가 스크롤하면 건너뜀). "이용 방법" 단계는 화면이 처음 그려질 때 화면 아래 20% 구역이나 그보다 아래에 있으면 기다렸다가, 스크롤로 그 위까지 올라오면 순서대로 나타난다. 새로고침으로 돌아온 위치에서 이미 그 위에 있거나 지나쳤다면 애니메이션 없이 바로 보인다. 위치를 재는 E2E도 글꼴 로딩이 끝난 뒤 잰다.

기능 전용 타입을 다른 화면이나 임시 테스트 폴더에 두지 않는다. 같은 파일에 속한 스타일을 수정하며, 개편 때마다 별도 덮어쓰기 CSS를 추가하지 않는다. 제품 클래스 이름에는 `seed-` 접두사를 쓰지 않는다(SEED 컴포넌트 클래스와 헷갈린다). `main.tsx`는 SEED 컴포넌트 스타일 이후 제품 스타일을 불러온다.

## 실행·검증

```powershell
npm ci
npm run dev
npm run build
npm run lint
npm run test:e2e -- --workers=2
npm run test:e2e:preview -- --workers=2
```

Playwright는 설치된 Google Chrome을 사용하며 5178 포트에서 외부 API를 모킹한다. 실제 Spotify OAuth 연결은 별도로 검증한다.

브랜드 글꼴 `public/fonts/DNFBitBitv2.otf`(1.8 MB)는 네오플 라이선스상 수정·서브셋할 수 없다. 헤더·푸터 로고는 이 글꼴로 조판한 윤곽선을 `BrandLogo.tsx`에 SVG로 넣어 화면마다 글꼴을 받지 않으며, 원본 글꼴은 공유 이미지를 만들 때만 불러온다. 로고 문구를 바꾸면 윤곽선을 다시 추출한다. 화면 제목은 `RouteTitle.tsx`에서 경로별로 정하고, 링크 미리보기용 `og:` 태그는 `index.html`에 절대 주소로 둔다. 글·댓글·알림 시각은 `src/shared/dates.ts`의 `activityTime`(일주일 안은 "3분 전" 같은 상대 시간)으로 표시하고, 정확한 시각은 `title`로 보여준다. 분석 기록 날짜는 기존 `historyFormat.ts`를 쓴다.

`test:e2e:preview`는 실제 배포용 빌드를 대상으로 같은 테스트를 실행한다. `build`는 초기 JavaScript 합계가 gzip 150 kB 이하이고, 개별 JavaScript 파일이 500 kB 이하인지도 확인한다. 첫 다운로드에는 랜딩 화면만 들어간다. 분석·결과·커뮤니티·마이페이지·로그인·OAuth 콜백 화면은 방문할 때 불러오며, 다운로드 중에는 로딩 상태와 실패 시 새로고침 안내를 제공한다. 분석·결과 화면(`src/routeModules.ts`)은 전환을 기다리지 않도록 미리 받는다: 랜딩·헤더의 해당 링크에 포인터나 포커스가 닿을 때, 저장된 결과가 있는 랜딩의 유휴 시간, 분석이 진행되는 동안. 랜딩의 펫 상세 다이얼로그와 헤더의 프로필 메뉴도 처음 쓸 때 불러온다. 공유 이미지 생성 코드는 공유창을 열 때 동적으로 불러온다. 로딩 중에도 창을 닫을 수 있으며, 코드 다운로드 또는 이미지 생성 실패 시 다시 만들기를 제공한다.

개발 서버 주소는 `http://127.0.0.1:5173`이다. 백엔드와 DB를 함께 띄우는 순서와 인증키 설정은 [루트 README](../README.md#로컬-실행)를 참고한다.

분석 캐시는 로그인 세션별, 커뮤니티 기록·도감은 사용자 ID별로 분리한다. 커뮤니티 글·댓글은 보는 사람(`guest` 또는 사용자 ID, `useViewer`)별로 캐시한다. 로그인 상태였던 탭은 세션 확인이 끝날 때까지 글 목록 요청을 미루고, 그 밖의 경우 게스트 목록을 먼저 보여준 뒤 로그인이 확인되면 같은 목록을 자리표시로 둔 채 다시 받는다. 게스트로 확인된 세션은 `sessionId`를 바꾸지 않는다. 브라우저 기록 분리에 사용하는 JWT subject는 인증 검증을 대신하지 않는다.

휴대폰 하단 탭(SEED Bottom Navigation)은 루트 화면에만 둔다. 뒤로 가기 버튼이 있는 글 상세·기록 상세에서는 숨긴다. 하단 탭과 커뮤니티의 고정 글쓰기 버튼은 각각 `Snackbar.AvoidOverlap`으로 감싸 스낵바가 그 위에 뜨도록 한다. 탭 아이콘은 모두 Fill이고 선택한 탭은 색 톤과 굵기로 구분하며, 라벨은 글자 크기 설정과 관계없이 13px로 고정한다. 휴대폰 헤더에는 알림만 두고, 프로필 보기와 로그아웃은 ‘마이’ 탭(마이페이지)에서 한다. 탐색과 필터는 SEED 기준으로 구분한다. 페이지를 옮기는 ‘최근 결과·분석 기록·만난 펫’은 SEED Tabs(`TasteNav`)이고, 같은 목록을 거르는 커뮤니티 펫 필터는 Segmented Control(휴대폰)이나 Chip(768px부터)이다. `TasteNav`는 화면 모듈을 받는 동안의 틀(`PagePending`)에도 들어가므로, 첫 다운로드가 커지지 않게 `routeModules.ts`의 `loadTasteNav`로 따로 받고 그동안 같은 높이(44px)의 자리표시를 둔다.

모바일 커뮤니티에서는 하단 탭 위에 ‘한 곡 올리기’ 버튼을 하나만 표시한다. 휴대폰의 펫 필터는 SEED Segmented Control(`seed-design/ui/segmented-control`)이다. 세그먼트마다 최소 너비가 86px이라 필터는 피드 바로 위 한 줄을 다 쓰고, 정렬과 검색은 그 아래 줄 오른쪽에 둔다. 768px부터는 같은 필터를 Chip으로 보여주고 정렬·검색과 한 줄에 둔다. 검색을 열면 입력란이 아래에 펼쳐진다. 검색창은 SEED Search Input(`seed-design/ui/search-input`)이다. Enter로 검색하고(한글 조합을 확정하는 Enter는 제외), 글자가 있을 때 보이는 지우기 버튼은 입력과 검색 결과를 함께 비운다. 검색하면 최근 검색어를 닫고 입력란 포커스를 풀어 휴대폰 키보드를 내린다(최근 검색어를 눌러 검색할 때도 같다). 휴대폰에서 입력 중에 피드를 누르거나 스크롤해도 키보드를 내리고, 입력란·지우기 버튼·최근 검색어 패널을 누를 때는 그대로 둔다(`useLowerKeyboardOnTouch`). Esc는 최근 검색어나 검색창을 닫을 뿐 브라우저 기본 동작처럼 검색어를 지우지 않는다. 최근 검색어는 SEED List 행(행을 누르면 검색, 뒤쪽 버튼으로 삭제)으로 보여준다. 휴대폰의 ‘한 곡 올리기’ 버튼(FAB)은 화면 가장자리와 하단 탭에서 각각 20px 떨어진다. HOT 검색 결과가 비면 ‘검색어 지우기’와 ‘최신순으로 보기’를 제공한다. 전자는 정렬과 펫 필터를 유지하고 후자는 검색어와 펫 필터를 유지한다.

글쓰기 창의 곡 검색도 SEED Search Input에 ‘검색’ 버튼을 붙여 쓰고, 입력을 멈추면 0.5초 뒤 자동으로 검색한다. 결과는 SEED List 행(앨범아트·곡명·아티스트·추가 아이콘)이며 행 전체가 눌림 크기 반응(scale feedback)을 받는다. Enter로 검색하면 키보드를 내리고, 휴대폰에서 결과를 누르거나 스크롤해도 내린다. 앨범아트가 없으면 SEED ContentPlaceholder에 음표 아이콘을 표시한다. 알림 목록도 SEED List로, 행 전체가 글로 가는 링크이고 읽지 않은 알림은 List의 강조 배경과 점으로 표시한다.

커뮤니티 글은 문장을 먼저, 곡은 가벼운 행(앨범아트·곡명·아티스트·Spotify 로고)으로 보여준다. 태그(최대 5개, 각 30자)는 일반 텍스트로 나열하고, 카드보다 길면 카드 폭에서 말줄임으로 자른다. Spotify 플레이어(iframe)는 "듣기"를 눌렀을 때만 불러온다. 비로그인 사용자가 피드나 글 상세에서 공감·댓글을 누르면 같은 SEED AlertDialog로 로그인 여부를 묻는다. 로그인 링크의 `next`에는 현재 경로와 쿼리를 유지한다.

운영 빌드(`vite.config.ts`)는 `index.html`에 API 주소(`src/shared/api/origins.ts`) preconnect를 넣고, `vercel.json`은 해시된 `/assets/*`를 1년간 캐시하며 그 경로는 SPA로 rewrite하지 않는다.
