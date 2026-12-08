# 안재영의 방 — 3D 포트폴리오

> 새로운 경험을 추구하는 Full-Stack Developer 안재영의 포트폴리오. 작은 방을 둘러보며 책장의 책을 꺼내 읽는 방식입니다.

### 👉 [ababqw123.github.io/room-portfolio](https://ababqw123.github.io/room-portfolio/)

![방 미리보기](blender/preview_day.png)

## 둘러보는 법

| 하는 것 | 결과 |
|---|---|
| 책장 위 이름표(경력 · 회사 프로젝트 · 개인·오픈소스 · About) 클릭 | 책이 책상으로 날아와 펼쳐짐 |
| 펼친 책의 오른쪽 / 왼쪽 클릭 (또는 ← → 키) | 다음 장 / 이전 장으로 넘김 |
| 목차 항목 클릭 | 해당 페이지로 바로 이동 |
| 노트북(💻 소개) 클릭 | 이름 · 이메일 · GitHub · 블로그 · Notion |
| 스탠드 · 고양이 · 머그컵 · 화분 등 소품 클릭 | 통통 튀며 말풍선 |
| 오른쪽 위 ☀️ / 🌙 (또는 스탠드 클릭) | 낮 / 밤 전환 (기본값은 접속 시각) |
| 드래그 / 마우스 휠 | 방 둘러보기 / 확대·축소 |
| ESC | 책 · 노트북 화면 닫기 |

모바일에서는 책이 한 쪽씩 펼쳐지고, WebGL을 쓸 수 없는 환경에서는 같은 내용을 일반 문서로 보여 줍니다.

## 연락처

- Email: [ababqw123@naver.com](mailto:ababqw123@naver.com)
- GitHub: [github.com/ababqw123](https://github.com/ababqw123)
- Blog: [startedev-jay.tistory.com](https://startedev-jay.tistory.com)
- Notion: [포트폴리오](https://development-jay.notion.site/41cc7de326d94c638c7ad7d4e77ef4de)

## 기술 스택

- **Web**: Next.js 16 (App Router, static export) · React 19 · TypeScript
- **3D**: three.js · React Three Fiber · drei (`<Html>`로 노트북 화면에 실제 HTML 링크)
- **Modeling**: Blender 5.3 — `bpy` 스크립트로 방 전체를 코드로 생성하고, 조명을 텍스처에 베이크(낮/밤 2벌)
- **Test**: Vitest(페이지 나누기 · 책 상태 · 카메라 · 콘텐츠 검증) · Playwright E2E(데스크톱 · 모바일 · WebGL 미지원)
- **Deploy**: GitHub Actions → GitHub Pages

## 로컬 실행

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 단위 테스트
npm run e2e        # E2E (처음이면 npx playwright install chromium)
npm run build      # out/ 정적 파일 생성
```

방 모델을 다시 만들려면 (Blender 필요, CPU 베이크 수십 분):

```bash
blender --background --python blender/build_room.py              # 베이크 + public/models/room_{day,night}.glb
blender --background --python blender/build_room.py -- --preview # 미리보기 렌더만
blender --background --python blender/check_glb.py               # glb 검증
```

## 구조

```
app/          페이지 · 레이아웃
components/   Experience(전체 흐름) · Book · BookOverlay(책 읽기) · LaptopScreen · ShelfLabels · PopProps · Room
content/      책 내용(JSON) — 경력 · 회사 프로젝트 · 개인 프로젝트 & 오픈소스 · About
lib/          페이지 나누기 · 책 상태 머신 · 카메라 궤도 계산
blender/      방 생성 · 베이크 · 검증 스크립트
e2e/          Playwright 테스트
```

내용을 고치려면 `content/*.json`만 수정하면 됩니다. 페이지는 화면 크기에 맞춰 자동으로 나뉩니다.

## 배포

`main`에 push하면 `.github/workflows/deploy.yml`이 테스트 → 빌드 → GitHub Pages 배포를 진행합니다.

---

[sooah's room](https://www.sooahs-room-folio.com/)에서 아이디어를 얻었고, 코드와 3D 에셋은 모두 직접 만들었습니다.
