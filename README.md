<div align="center">

# MusicPets

**좋아하는 음악 속에, 나를 닮은 펫.**

Spotify에서 최근 4주 동안 즐겨 들은 곡으로 음악 취향을 분석하고,<br>
취향이 가장 가까운 음악 펫을 찾아 공유 카드와 커뮤니티로 나누는 웹 서비스입니다.

[서비스 바로가기](https://musicpets.store) · [프론트 문서](frontend/README.md) · [배포 문서](deploy/README.md) · [부하 테스트 결과](loadtest/RESULTS.md)

<img src=".github/assets/desktop-landing.png" alt="MusicPets 첫 화면" width="860">

</div>

## 프로젝트 개요

모바일에서는 홈의 펫을 좌우로 넘겨 보고 바로 취향 분석을 시작할 수 있습니다. 저장된 결과가 있으면 내 펫과 매칭 점수가 먼저 보입니다. 주요 화면은 하단의 홈·내 취향·커뮤니티·마이 탭으로 이동합니다.

| 항목 | 내용 |
| --- | --- |
| 개발 기간 | 2026.08 ~ 2026.11 (로컬에서 개발한 뒤 GitHub에 올림) |
| 개발 인원 | 1명 (기획·디자인·프론트엔드·백엔드·인프라) |
| 서비스 주소 | 웹 [musicpets.store](https://musicpets.store) · API `api.musicpets.store` |
| 배포 환경 | Vercel(프론트) · AWS EC2 시드니 t3.small + Docker Compose(백엔드) |

음악 취향을 숫자 목록이 아니라 **나를 닮은 캐릭터**로 보여주는 것이 목표입니다. 로그인하면 Spotify의 최근 4주 상위 곡을 가져와 13개 장르 비중으로 바꾸고, 다섯 마리 펫의 장르 성향과 비교해 가장 가까운 펫을 찾습니다. 결과는 공유 카드로 저장하거나 커뮤니티에 "오늘의 한 곡"으로 나눌 수 있습니다.

## 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| Frontend | ![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white) ![React Router](https://img.shields.io/badge/React_Router_7-CA4245?logo=reactrouter&logoColor=white) ![TanStack Query](https://img.shields.io/badge/TanStack_Query_5-FF4154?logo=reactquery&logoColor=white) ![Zustand](https://img.shields.io/badge/Zustand-443E38) ![Zod](https://img.shields.io/badge/Zod-3E67B1?logo=zod&logoColor=white) ![SEED Design](https://img.shields.io/badge/SEED_Design-FF6F0F) ![Rive](https://img.shields.io/badge/Rive-1D1D1D) |
| Backend | ![Java](https://img.shields.io/badge/Java_21-ED8B00?logo=openjdk&logoColor=white) ![Spring Boot](https://img.shields.io/badge/Spring_Boot_3.5-6DB33F?logo=springboot&logoColor=white) ![Spring Security](https://img.shields.io/badge/Spring_Security-6DB33F?logo=springsecurity&logoColor=white) ![JPA](https://img.shields.io/badge/Spring_Data_JPA-59666C?logo=hibernate&logoColor=white) ![JWT](https://img.shields.io/badge/JWT-000000?logo=jsonwebtokens&logoColor=white) ![Flyway](https://img.shields.io/badge/Flyway-CC0200?logo=flyway&logoColor=white) |
| Data | ![MySQL](https://img.shields.io/badge/MySQL_8.0-4479A1?logo=mysql&logoColor=white) ![Redis](https://img.shields.io/badge/Redis_7.4-DC382D?logo=redis&logoColor=white) |
| External API | ![Spotify](https://img.shields.io/badge/Spotify_Web_API-1DB954?logo=spotify&logoColor=white) ![Last.fm](https://img.shields.io/badge/Last.fm-D51007?logo=lastdotfm&logoColor=white) ![Gemini](https://img.shields.io/badge/Gemini-8E75B2?logo=googlegemini&logoColor=white) |
| Infra | ![AWS EC2](https://img.shields.io/badge/AWS_EC2-FF9900?logo=amazonec2&logoColor=white) ![S3](https://img.shields.io/badge/S3_Backup-569A31?logo=amazons3&logoColor=white) ![Docker](https://img.shields.io/badge/Docker_Compose-2496ED?logo=docker&logoColor=white) ![Nginx](https://img.shields.io/badge/Nginx_1.28-009639?logo=nginx&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white) ![Let's Encrypt](https://img.shields.io/badge/Let's_Encrypt-003A70?logo=letsencrypt&logoColor=white) |
| Test·CI | ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white) ![JUnit5](https://img.shields.io/badge/JUnit_5-25A162?logo=junit5&logoColor=white) ![Testcontainers](https://img.shields.io/badge/Testcontainers-291A3F) ![k6](https://img.shields.io/badge/k6-7D64FF?logo=k6&logoColor=white) |

## 핵심 기능

### 1. 음악 취향 분석과 펫 매칭

- Spotify OAuth로 로그인하고 `short_term`(최근 약 4주) 상위 **최대 20곡**을 가져옵니다.
- 곡·아티스트의 Last.fm 태그를 13개 장르로 정규화합니다. 사전에 없는 낯선 태그는 Gemini가 분류하고 결과를 DB에 저장해 다음 분석에서 재사용합니다.
- 사용자 장르 벡터와 펫 5마리의 장르 성향을 **코사인 유사도**로 비교해 가장 가까운 펫과 매칭 점수를 보여줍니다.
- 취향 한 줄 설명(Gemini), 대중성 지표(Last.fm 청취자 수), 비슷한 아티스트 추천은 펫 결과를 먼저 보여준 뒤 이어서 불러옵니다.
- 청취곡에 자주 등장한 이름을 최대 다섯 개 골라 [기준 아티스트](GLOSSARY.md)와 비슷한 아티스트를 추천합니다. 대소문자와 앞뒤 공백만 다른 이름은 한 번만 반영하고, 이미 들은 아티스트는 이름과 Spotify ID로 제외합니다.
- Last.fm의 빈 태그 목록과 미등록 응답은 정상으로 처리합니다. 태그 형식이 잘못된 응답은 캐시에 저장하지 않고 해당 곡의 조회 실패로 셉니다. 일부 곡의 조회가 실패해도 나머지 곡으로 분석하며, 실패한 곡이 절반을 넘으면 분석 결과를 저장하지 않습니다.

### 2. 공유 카드

- 펫·매칭 점수·상위 장르·취향 설명을 한 장의 이미지로 만들어 PNG로 저장하거나 Web Share API로 공유합니다.

### 3. 분석 기록과 취향 비교

- 최근 10번의 분석을 보관하고, 두 기록의 장르 비중 변화와 만난 펫을 나란히 비교합니다.
- 최근 결과와 만난 펫에서 ‘다시 분석하기’를 누르면 새로 분석합니다. 저장된 결과를 열 때는 분석을 실행하지 않습니다.
- 해설과 추천은 최신 분석에만 추가합니다. 기록을 삭제하면 해당 분석의 임시 청취곡도 지우며, 삭제 후 추천을 다시 요청해도 외부 조회를 시작하지 않습니다.
- 분석에서 만난 펫은 도감에 모이고, 펫마다 이야기가 열립니다.

### 4. 커뮤니티 "오늘, 어떤 음악 들었어요?"

- Spotify 곡 검색으로 한 곡을 고르고 사연과 태그를 붙여 올립니다.
- 전체·나와 같은 펫·다른 펫 필터, 내용·태그 검색, 최신순·HOT 보기, 공감, 댓글·답글을 지원합니다.
- 공감 10개를 처음 받은 글은 그때부터 7일간 HOT에 올라갑니다. 최근 선정된 글부터 표시하며 공감을 취소하거나 다시 눌러도 순서와 기간은 그대로입니다.
- 목록 끝에 가까워지면 다음 20개를 자동으로 불러옵니다. 음악을 듣다가 공감하거나 댓글을 달아도 글의 순서는 유지됩니다.
- 펫 필터는 공유 링크에 지정된 펫을 우선하고, 지정이 없으면 내 최신 분석 펫을 기준으로 삼습니다.
- 내 글의 공감·댓글과 내 댓글의 답글은 알림으로 받습니다. 알림을 열어 답글을 달면 그 대화에 머물고, 새 원댓글을 쓰면 최신 댓글 목록으로 이동합니다.

### 5. 안정성과 보안

- Access 토큰은 메모리에, refresh 토큰은 HttpOnly·Secure·SameSite 쿠키에 두고 DB에는 SHA-256 해시만 저장합니다.
- 공개 글과 댓글은 토큰 없이도 읽을 수 있습니다. 만료된 Bearer 토큰을 보내면 서버가 401을 반환하고, 앱은 토큰을 갱신해 한 번 더 조회합니다.
- Spotify 토큰은 AES-GCM으로 암호화해 저장합니다.
- 계정·IP별 요청 제한과 외부 API 동시 실행 상한을 두고, 같은 요청은 SingleFlight로 하나로 모읍니다.
- 게시글 작성과 곡 변경은 Spotify에서 곡을 확인하는 동안만 외부 동시 실행 수에 포함합니다. 같은 곡의 본문이나 태그만 수정하면 곡을 다시 조회하지 않습니다.
- 공개 Last.fm 정보만 Redis에 캐시하고(태그 7일·청취자 수 1일·빈 결과 10분), Redis 장애 시 30초 동안 직접 조회로 우회합니다.

## 실서비스 화면

> 화면은 로컬 개발 서버에 예시 데이터를 넣어 캡처했습니다. 실제 사용자 정보는 들어 있지 않습니다.

### 데스크톱

| 이용 방법 | 분석 결과 |
| --- | --- |
| <img src=".github/assets/desktop-how-it-works.png" alt="이용 방법"> | <img src=".github/assets/desktop-result.png" alt="분석 결과"> |
| **공유 카드** | **취향 비교** |
| <img src=".github/assets/desktop-share-card.png" alt="공유 카드"> | <img src=".github/assets/desktop-history.png" alt="분석 기록 비교"> |
| **커뮤니티** | **오늘의 한 곡 올리기** |
| <img src=".github/assets/desktop-community.png" alt="커뮤니티 피드"> | <img src=".github/assets/desktop-composer.png" alt="게시글 작성"> |
| **만난 펫** | **알림** |
| <img src=".github/assets/desktop-pets.png" alt="만난 펫 도감"> | <img src=".github/assets/desktop-notifications.png" alt="알림"> |

## 아키텍처

```mermaid
flowchart LR
  user([사용자 브라우저])

  subgraph vercel[Vercel]
    web[React SPA<br/>musicpets.store]
  end

  subgraph ec2["AWS EC2 · ap-southeast-2 · t3.small"]
    direction TB
    nginx[Nginx 1.28<br/>TLS · HTTP/2]
    api[Spring Boot 3.5<br/>Java 21]
    mysql[(MySQL 8.0)]
    redis[(Redis 7.4<br/>공개 메타데이터 캐시)]
    nginx --> api
    api --> mysql
    api --> redis
  end

  subgraph ext[외부 API]
    spotify[Spotify<br/>OAuth · 상위 곡 · 검색]
    lastfm[Last.fm<br/>태그 · 유사 아티스트]
    gemini[Gemini<br/>태그 분류 · 취향 설명]
  end

  s3[(S3<br/>일일 DB 백업)]

  user -- 정적 파일 --> web
  user -- "HTTPS API (CORS)<br/>api.musicpets.store" --> nginx
  api --> spotify
  api --> lastfm
  api --> gemini
  mysql -. "매일 03:15 백업" .-> s3
```

- 브라우저가 API 서버를 직접 호출합니다. Vercel 프록시 없이 CORS와 쿠키 정책으로 출처를 제한합니다.
- 한 대의 EC2에서 Compose로 네 컨테이너를 메모리 상한(백엔드 768MiB·MySQL 512MiB·Redis 128MiB·Nginx 64MiB)과 함께 실행합니다.
- DB와 Redis 포트는 외부에 열지 않고, Nginx만 80·443을 받습니다.

## 계층 구조

```mermaid
flowchart TB
  subgraph web["Web 계층"]
    filter[JwtAuthenticationFilter<br/>RequestLimitInterceptor]
    controller["@RestController 7개<br/>Auth · Analysis · User · Post · Comment<br/>TrackSearch · Notification"]
    advice[ApiExceptionHandler<br/>ErrorCode → ApiError]
  end

  subgraph service["Service 계층"]
    analysis[AnalysisService<br/>MatchService · UserVectorService]
    genre[NormalizationService<br/>GenreDictionary · LlmGenreClassifier]
    community[PostService · CommentService<br/>NotificationService]
    authsvc[AuthService · ProfileService<br/>RecommendationService · TasteCommentService]
  end

  subgraph infra["Infrastructure 계층"]
    repo[JPA Repository<br/>User · Post · Comment · AnalysisHistory ...]
    cache[MusicMetadataCache<br/>Redis · SingleFlight]
    clients[SpotifyService · LastfmService<br/>GeminiClient]
  end

  filter --> controller --> service
  controller -. 예외 .-> advice
  service --> repo
  service --> cache --> clients
  service --> clients
```

```text
frontend/src
├─ App.tsx         라우터·전역 Provider (routeModules.ts: 화면별 지연 로딩)
├─ features/       화면 단위 기능 (analysis, result, history, community, notifications, auth ...)
├─ shared/         API 클라이언트·공통 컴포넌트·훅
└─ seed-design/    SEED Design 토큰과 확장 컴포넌트

backend/src/main/java/store/musicpets
├─ auth · jwt · config        로그인·토큰·보안 설정
├─ analysis · genre · matching · taste · recommendation   분석 도메인
├─ community · notification · user                        서비스 도메인
├─ spotify · lastfm · llm · cache · concurrency          외부 연동·캐시·요청 병합
└─ error · ratelimit · paging                             공통
```

## ERD

```mermaid
erDiagram
  users ||--o| spotify_tokens : "Spotify 연결"
  users ||--o{ refresh_tokens : "로그인 세션"
  users ||--o{ user_characters : "만난 펫"
  users ||--o| latest_analyses : "최근 결과"
  users ||--o{ analysis_history : "분석 기록"
  users ||--o{ posts : "작성"
  users ||--o{ comments : "작성"
  users ||--o{ post_likes : "공감"
  users ||--o{ activity_notifications : "받는 알림"
  posts ||--o{ post_tags : "태그"
  posts ||--o{ comments : "댓글"
  posts ||--o{ post_likes : "공감"
  comments ||--o{ comments : "답글"

  users {
    bigint id PK
    varchar spotify_id UK
    varchar display_name
    varchar nickname
    varchar analyzed_pet
    datetime created_at
  }
  spotify_tokens {
    bigint user_id PK
    varchar access_token "AES-GCM"
    varchar refresh_token "AES-GCM"
    datetime expires_at
  }
  refresh_tokens {
    bigint id PK
    bigint user_id
    varchar token UK "SHA-256"
    datetime expires_at
  }
  user_characters {
    bigint user_id PK
    varchar character_slug PK
  }
  latest_analyses {
    bigint user_id PK
    varchar analysis_id
    longtext result_json
  }
  analysis_history {
    bigint id PK
    bigint user_id FK
    varchar analysis_id
    longtext result_json
  }
  tag_normalizations {
    varchar tag PK
    varchar main_genre
    datetime classified_at
  }
  posts {
    bigint id PK
    bigint author_id FK
    varchar caption
    varchar track_uri
    varchar track_name
    varchar track_artist
    bigint like_count
    datetime hot_at
    datetime created_at
  }
  post_tags {
    bigint post_id PK
    int tag_order PK
    varchar tag
  }
  comments {
    bigint id PK
    bigint post_id FK
    bigint author_id FK
    bigint parent_id FK
    varchar body
    boolean deleted
  }
  post_likes {
    bigint id PK
    bigint post_id FK
    bigint user_id FK
  }
  activity_notifications {
    bigint id PK
    bigint recipient_id FK
    bigint actor_id FK
    enum kind "COMMENT · LIKE · REPLY"
    bigint post_id
    datetime read_at
  }
```

- 스키마는 Flyway SQL로 관리하고 Hibernate는 `ddl-auto=validate`로 검사합니다. 버전별 변경 내용은 [MIGRATIONS.md](backend/MIGRATIONS.md)에 있습니다.
- `post_likes`는 `(post_id, user_id)` 유니크로 중복 공감을 막습니다. 공감 수와 최초 HOT 선정 시각을 한 트랜잭션에서 저장하고 `(hot_at, id)` 인덱스로 HOT 목록을 조회합니다.
- `tag_normalizations`는 Gemini가 분류한 태그를 사용자와 관계없이 재사용하는 사전입니다.

## 배포 파이프라인

```mermaid
flowchart LR
  dev[main 푸시 / PR] --> ci

  subgraph ci["GitHub Actions"]
    direction TB
    ops[운영 스크립트 테스트<br/>Python unittest]
    fe[Frontend<br/>lint · Vercel 설정 검사<br/>Playwright e2e]
    be[Backend<br/>JUnit · MySQL 마이그레이션 검사<br/>bootJar]
    image[Docker 이미지 빌드<br/>sha-커밋 태그 푸시]
    ops --> image
    fe --> image
    be --> image
  end

  dev -- Git 연동 --> vercel[Vercel<br/>프론트 빌드·배포]
  image --> hub[(Docker Hub<br/>sdw0501/musicpets)]

  subgraph ec2["EC2 배포 타이머 (5분 간격)"]
    direction TB
    check[GitHub API로<br/>main CI·이미지 성공 확인] --> pull[이미지 pull]
    pull --> backup[DB 백업 → S3]
    backup --> swap[백엔드 컨테이너만 교체]
    swap --> health{readiness ·<br/>공개 API 확인}
    health -- 성공 --> done[배포 완료]
    health -- 실패 --> rollback[이전 이미지로 되돌림]
  end

  ci -. 성공 여부 조회 .-> check
  hub -. sha 태그 .-> pull
```

- CI에서 서버로 SSH 접속하지 않습니다. 서버가 검증을 통과한 이미지만 직접 가져가므로 외부에 배포 키를 둘 필요가 없습니다.
- 백엔드 이미지는 커밋 SHA 태그로만 배포해, 실패하면 직전 태그로 바로 되돌릴 수 있습니다.
- 인증서는 Let's Encrypt로 발급·갱신하고, DB는 매일 S3에 백업해 14일 보관합니다. 자세한 절차는 [배포 안내](deploy/README.md)에 있습니다.

## 테스트와 성능

| 구분 | 내용 |
| --- | --- |
| 프론트 e2e | Playwright 222개 (외부 API는 모의 응답) |
| 백엔드 | Gradle `test`로 JUnit 기본 테스트 실행 · `migrationTest`로 Testcontainers MySQL 마이그레이션 검사 |
| 부하 테스트 | k6, 시드니 t3.small에서 **360 RPS 3분 유지 · p95 18.30ms · 429·5xx 0건** (400 RPS에서 한계) |

측정 조건과 단계별 수치는 [loadtest/RESULTS.md](loadtest/RESULTS.md)에 있습니다.

---

## 저장소 구성

- `frontend/`: React 웹 앱. 실행·구조는 [프론트 문서](frontend/README.md).
- `backend/`: Java 21 / Spring Boot API와 MySQL 저장소.
- DB 구조 변경: [Flyway 도입·변경 절차](backend/MIGRATIONS.md). Hibernate 자동 변경 대신 SQL 버전으로 관리합니다.
- `shared/characters.json`: 프론트 도감과 백엔드 매칭이 함께 쓰는 캐릭터 원본.
- `deploy/`, `compose.production.yaml`: 운영 배포. `loadtest/`: k6 부하 테스트.

프론트와 백엔드는 각각 실행하되 빌드 시 `shared/`의 상대 경로를 유지합니다. 실제 서버 실행에는 DB 및 Spotify·Last.fm·Gemini 환경 설정이 필요하며, 필요한 값은 `.env.example`과 `backend/.env.example`에 있습니다. 운영 주소·환경변수·CI 설정은 [배포 안내](deploy/README.md)를 참고합니다.

## 로컬 실행

Windows PowerShell 기준이며 Node.js, JDK 21, Docker가 필요합니다. 아래 세 단계는 저장소 루트에서 시작하고, 백엔드와 프론트는 각각 다른 터미널에서 실행합니다.

1. 루트의 `.env.example`을 `.env`로 복사하고 `MYSQL_PASSWORD`와 `MYSQL_ROOT_PASSWORD`를 서로 다른 값으로 정한 뒤 MySQL(3307)과 Redis(6379)를 띄웁니다.

   ```powershell
   docker compose up -d
   ```

2. `backend/.env.example`을 `backend/.env`로 복사합니다. `DB_PASSWORD`는 루트 `.env`의 `MYSQL_PASSWORD`와 같은 값으로, `JWT_SECRET`은 아래 첫 명령으로 만든 키로 채우고 Spotify·Last.fm·Gemini(`GOOGLE_API_KEY`) 키를 넣습니다. `JWT_SECRET`이 비어 있으면 서버가 시작하지 않습니다. 백엔드는 `backend/`에서 실행할 때 이 파일을 읽고 8080 포트로 뜹니다.

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(64).toString('base64'))"
   cd backend
   .\gradlew.bat bootRun
   ```

3. 프론트 개발 서버는 `http://127.0.0.1:8080`의 백엔드를 부릅니다.

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

브라우저는 **http://127.0.0.1:5173**으로 엽니다. `localhost`와 섞으면 로그인 쿠키가 전달되지 않습니다. Spotify 개발자 앱의 Redirect URI에는 `http://127.0.0.1:8080/login/oauth2/code/spotify`를 등록합니다.
