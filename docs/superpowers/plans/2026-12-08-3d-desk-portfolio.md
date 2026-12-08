# 3D 책상 포트폴리오 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 밤의 개발자 작업실 3D 장면에서 노트북 화면(기본 정보)과 책장의 책 4권(목차·페이지 넘김)으로 포트폴리오를 보여주는 Next.js 사이트.

**Architecture:** Blender 5.3을 bpy 스크립트로 백그라운드 실행해 조명을 구운 `room.glb`를 만든다. Next.js(App Router, 정적 export) 안의 클라이언트 컴포넌트에서 React Three Fiber로 로드하고, 노트북 화면·책 페이지는 drei `<Html transform>`로 실제 HTML을 얹는다. 콘텐츠는 `content/*.json`, 순수 로직(페이지 분할·카메라 제한·책 상태)은 테스트 가능한 TS 모듈로 분리한다.

**Tech Stack:** Next.js 16.5 · React 19.3 · three 0.187 · @react-three/fiber 9.8 · @react-three/drei 10.7 · Vitest 5 · Playwright · Blender 5.3 (bpy)

**Spec:** `docs/superpowers/specs/2026-12-08-3d-desk-portfolio-design.md`

## Global Constraints

- 전화번호, 퇴사 사유, 사진, 주소, 생년은 어디에도 넣지 않는다.
- 노트북에 애플 로고·브랜드 요소 없음.
- 카메라: 고정 위치, yaw ±90°(총 180°), pitch 소폭, 줌·이동 없음.
- 책 4권: `career` / `company` / `personal` / `about`. glb 오브젝트 이름 `book_career`, `book_company`, `book_personal`, `book_about`, `laptop_screen`.
- 한 번에 열린 책은 하나. 페이지 안 스크롤 금지, 넘치면 다음 페이지로 분할.
- 수치·성과는 PDF 원문 그대로, 새로 만들지 않는다. 출처 불일치 시 경력기술서 우선.
- 모바일(좁은 화면): 책을 열면 2D 책 오버레이로 읽는다.
- 이 폴더는 git 저장소가 아니며 사용자가 커밋을 요청하지 않았다 → 커밋 단계 없음.

## Review Focus

1. 긴 URL·영문 토큰이 페이지 폭을 넘김 → 줄바꿈되어 페이지 안에 머물러야 함 (Task 2 테스트)
2. 책이 날아가는/넘어가는 애니메이션 중 다른 책·버튼 연타 → 무시되고 상태가 꼬이지 않아야 함 (Task 6 reducer 테스트)
3. 책이 열린 상태에서 창 크기가 데스크톱↔모바일로 바뀜 → 같은 책·같은 페이지로 표시 방식만 전환 (Task 7 테스트)
4. WebGL 미지원 브라우저 → 빈 화면 대신 2D 목록으로 콘텐츠와 링크 제공 (Task 7 테스트)
5. glb 로딩이 느림 → 진행률이 보이는 로딩 화면, 로딩 전 클릭 무시 (Task 4)

---

### Task 1: 프로젝트 골격

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `vitest.config.ts`, `.gitignore`

- [ ] **Step 1:** `npx create-next-app@16.5.1 . --ts --app --eslint --no-tailwind --no-src-dir --import-alias "@/*" --use-npm` (기존 `docs/`, PDF는 그대로 둔다)
- [ ] **Step 2:** 의존성 추가: `three@0.187 @react-three/fiber@9.8 @react-three/drei@10.7`, dev: `vitest @types/three @playwright/test`
- [ ] **Step 3:** `next.config.ts`에 `output: 'export'`, `images: { unoptimized: true }`. `package.json` scripts: `"test": "vitest run"`, `"e2e": "playwright test"`.
- [ ] **Step 4:** 검증: `npm run build` → `out/index.html` 생성, `npm test` → "No test files found" 외 오류 없음.

### Task 2: 콘텐츠와 페이지 분할

**Files:**
- Create: `content/types.ts`, `content/career.json`, `content/company.json`, `content/personal.json`, `content/about.json`, `content/profile.json`, `lib/paginate.ts`
- Test: `lib/paginate.test.ts`, `content/content.test.ts`

**Interfaces:**
- Produces:
  - `type BookId = 'career' | 'company' | 'personal' | 'about'`
  - `type Link = { label: string; href: string }`
  - `type Block = { kind: 'heading' | 'meta' | 'text' | 'bullets' | 'tags' | 'links'; text?: string; items?: string[]; links?: Link[] }`
  - `type Entry = { id: string; title: string; blocks: Block[] }`
  - `type Book = { id: BookId; title: string; color: string; entries: Entry[] }`
  - `type Profile = { name: string; role: string; tagline: string; links: Link[] }` (email은 `mailto:`)
  - `type Page = { entryId: string | null; blocks: Block[] }` (`entryId === null`은 목차)
  - `paginate(book: Book, fits: (blocks: Block[]) => boolean): { pages: Page[]; toc: { entryId: string; title: string; page: number }[] }`
  - `getBook(id: BookId): Book`, `profile: Profile` (`content/index.ts`)

- [ ] **Step 1: 실패하는 테스트**
  - `paginate`: 0페이지는 목차. 각 entry는 새 페이지에서 시작. `fits`가 false를 내면 직전 블록까지 끊고 다음 페이지로. 블록 하나가 단독으로도 안 맞으면 그 블록 단독 페이지(무한루프 금지). `toc[i].page`는 해당 entry 첫 페이지 번호.
  - `content.test.ts`: 모든 책의 entry id 유일, 모든 `href`가 `https://` 또는 `mailto:`로 시작, 전체 JSON 문자열에 `010-`·`퇴사` 미포함, `company` entry 9개, `career` 4개, `personal` 5개.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현 + JSON 작성. 본문은 경력기술서·포트폴리오 PDF·Notion에서 요약(항목당 1~2페이지 분량). profile.tagline = "새로운 경험을 추구하는 개발자". 링크 목록은 스펙 6.3 그대로. VS Code 마켓플레이스 URL `https://marketplace.visualstudio.com/items?itemName=develop-jay.opencode-pixel-agents`는 실제 접속 확인 후에만 넣는다.
- [ ] **Step 4:** `npm test` → PASS.

### Task 3: Blender 방 생성

**Files:**
- Create: `blender/build_room.py`, `blender/check_glb.py`
- Output: `public/models/room.glb`, `blender/preview.png`

**Interfaces:**
- Produces: glb 안 오브젝트 이름 `laptop_screen`(화면 평면, +Z가 화면 법선이 아닌 glTF 기준으로 export된 평면), `book_career|company|personal|about`(각각 책장에 꽂힌 책), 정적 메쉬는 구운 텍스처 재질. 좌표계는 glTF(+Y up), 단위 m. 카메라 기준 위치 `CAMERA_POS = [0, 1.25, 1.6]`, 바라보는 점 `[0, 0.95, 0]`(책상 중심)을 스크립트 상단 상수로 두고 웹과 공유(`lib/sceneConstants.ts`에 동일 값).

- [ ] **Step 1:** `check_glb.py` 먼저 작성: glb import 후 위 5개 이름 존재, 총 삼각형 수 < 150k, 파일 크기 < 15MB 를 assert. 실행 → 파일 없어서 FAIL.
- [ ] **Step 2:** `build_room.py`: 씬 초기화 → 바닥·정면벽·좌우벽(카메라 뒤 1.5m까지 연장), 창문(밤하늘 emission), 책상, 의자, 책장(책 4권 + 장식 책), 스탠드(따뜻한 point/spot light ~2700K), 노트북(은색, 로고 없음, 화면 emission 푸른빛), 키보드, 머그컵, 화분, 포스트잇 "Hello!" 1장. Cycles로 정적 메쉬 diffuse+조명 베이크(오브젝트별 또는 아틀라스 UV) → baked 이미지 텍스처 재질로 교체 → glb export(+ preview 렌더 `blender/preview.png`, CAMERA_POS에서).
- [ ] **Step 3:** 실행: `blender --background --python blender/build_room.py` 후 `blender --background --python blender/check_glb.py` → PASS. `preview.png`를 눈으로 확인하고 분위기(어두운 방, 스탠드·화면 빛)가 맞을 때까지 반복.

### Task 4: 3D 장면과 카메라

**Files:**
- Create: `lib/sceneConstants.ts`, `lib/cameraLimits.ts`, `components/Experience.tsx`(client), `components/Room.tsx`, `components/LookAroundControls.tsx`, `components/Loader.tsx`; Modify: `app/page.tsx`
- Test: `lib/cameraLimits.test.ts`

**Interfaces:**
- Produces: `clampYaw(yaw: number): number` (±π/2), `clampPitch(p: number): number` (±0.15 rad), `<Room onBookClick={(id: BookId) => void} bookRefs />`, `CAMERA_POS`, `LOOK_AT`.

- [ ] **Step 1:** 테스트: `clampYaw(2)` = π/2, `clampYaw(-2)` = -π/2, `clampYaw(0.3)` = 0.3, pitch 동일. → FAIL → 구현 → PASS.
- [ ] **Step 2:** `Experience`: `<Canvas>` + `useGLTF('/models/room.glb')`, 구운 재질은 `MeshBasicMaterial`(map, colorSpace sRGB). `LookAroundControls`: 포인터 드래그(마우스·터치)로 목표 yaw/pitch 변경, 프레임마다 damp. 로드 전에는 `Loader`(drei `useProgress` 진행률)만 보이고 클릭 무시.
- [ ] **Step 3:** 검증: `npm run dev` + Playwright 스크린샷 — 방이 보이고 드래그 시 좌우 90°에서 멈춤, 콘솔 에러 없음.

### Task 5: 노트북 화면

**Files:**
- Create: `components/LaptopScreen.tsx`, `components/LaptopScreen.module.css`

**Interfaces:**
- Consumes: `profile`, glb의 `laptop_screen` 노드 transform.

- [ ] **Step 1:** `laptop_screen` 위치·크기에 맞춘 drei `<Html transform occlude>`에 이름, role, tagline, 링크(새 탭, `rel="noopener noreferrer"`). 터미널풍 어두운 배경.
- [ ] **Step 2:** 검증(Playwright): 화면 안 링크 4개(email, GitHub, 블로그, Notion)가 보이고 href 일치, 전화번호 텍스트 없음.

### Task 6: 책 열기·목차·넘김 (데스크톱)

**Files:**
- Create: `lib/bookState.ts`, `components/Book.tsx`, `components/BookPages.tsx`, `components/PageContent.tsx`, `components/PageMeasure.tsx`, `components/Book.module.css`
- Test: `lib/bookState.test.ts`

**Interfaces:**
- Produces:
  - `type BookState = { phase: 'shelf' | 'opening' | 'open' | 'flipping' | 'closing'; bookId: BookId | null; page: number; target: number }`
  - `type BookAction = { type: 'OPEN'; id: BookId } | { type: 'OPENED' } | { type: 'GOTO'; page: number; pageCount: number } | { type: 'FLIPPED' } | { type: 'CLOSE' } | { type: 'CLOSED' }`
  - `bookReducer(s: BookState, a: BookAction): BookState`
  - `<PageContent page={Page} />` (Task 7에서 재사용)
- [ ] **Step 1:** reducer 테스트: shelf에서만 OPEN 수락; opening/flipping/closing 중 OPEN·GOTO·CLOSE 무시; GOTO는 0..pageCount-1로 clamp, 현재 페이지와 같으면 무시; GOTO→flipping→FLIPPED 시 page=target; CLOSE→closing→CLOSED 시 shelf, bookId null. → FAIL → 구현 → PASS.
- [ ] **Step 2:** `PageMeasure`: 화면 밖 고정 크기 div에 블록을 렌더해 `scrollHeight <= clientHeight`로 `fits` 제공 → `paginate` 결과를 메모.
- [ ] **Step 3:** `Book`: OPEN 시 책장 위치 → 책상 위(LOOK_AT 앞) 이동 + 표지 회전으로 펼침, 카메라는 책상 근접 시점으로 이동(완료 시 OPENED). 펼친 양면에 `<Html transform>`로 왼쪽 page, 오른쪽 page+1(목차는 0페이지). 목차 항목 클릭 → GOTO. 이전/다음 버튼·페이지 가장자리 클릭 → GOTO ±2. 넘김 중엔 얇은 종이 메쉬가 넘어가는 애니메이션, 끝나면 FLIPPED 후 HTML 교체. 닫기 버튼·ESC → CLOSE → 책 복귀·카메라 원위치 → CLOSED. 책 hover 시 살짝 빠져나옴.
- [ ] **Step 4:** 검증(Playwright, 데스크톱 1440×900): 각 책 클릭 → 목차 보임 → 목차 마지막 항목 클릭 → 해당 제목 보임 → ESC → 책장 복귀. 애니메이션 중 다른 책 클릭해도 열린 책 유지. 콘솔 에러 없음.

### Task 7: 모바일 2D 폴백과 WebGL 폴백

**Files:**
- Create: `lib/useIsNarrow.ts`, `components/BookOverlay.tsx`, `components/BookOverlay.module.css`, `components/NoWebGL.tsx`; Modify: `components/Experience.tsx`

**Interfaces:**
- Consumes: `bookReducer`, `PageContent`, `paginate`.
- [ ] **Step 1:** `useIsNarrow()` = `matchMedia('(max-width: 768px)')`. 좁은 화면에서 phase가 `open`/`flipping`이면 3D 페이지 대신 `BookOverlay`(전체화면, 책 모양, 같은 state의 page 사용, 이전/다음/닫기, 스와이프 넘김).
- [ ] **Step 2:** WebGL 생성 실패 시 `NoWebGL`: profile + 4권의 목차·내용을 일반 HTML 목록으로.
- [ ] **Step 3:** 검증(Playwright): 390×844에서 책 열기 → 오버레이에 목차 보임 → 다음 → 내용 보임. 열린 상태에서 1440으로 리사이즈 → 같은 페이지가 3D로 보임. `--disable-webgl` 컨텍스트에서 NoWebGL 목록과 링크 보임.

### Task 8: 최종 검증

- [ ] `npm test`, `npm run lint`, `npm run build` 모두 통과.
- [ ] `npx serve out` 대상으로 Playwright e2e 전체 통과, 데스크톱·모바일 스크린샷을 사용자에게 제시.
- [ ] 모든 외부 링크 HEAD/GET 확인(200/3xx).
