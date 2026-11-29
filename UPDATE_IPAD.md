# iPad 전체 보기 닫기·가로/세로 전환 패치

기존 프로젝트에 덮어쓰는 부분 업데이트입니다. 복사본 날짜 이름 패치(`Name copied layouts with the copy date`)까지 적용된 버전을 기준으로 만들었습니다. 기존 프로젝트 폴더를 삭제하지 마세요.

## 고친 문제

### 1. iPad에서 전체 보기의 X가 가려지던 문제

iPad를 세로로 들고 전체 보기를 열면 팝업이 90도 돌아간 가로 모양으로 시작합니다. 이때 오른쪽 위 X는 실제 화면에서는 **오른쪽 아래 모서리**에 놓입니다. 이전 버전은 X를 모서리에서 3~10px 거리에 두었습니다. 팝업 크기도 Safari에서 실제 보이는 영역보다 커질 수 있는 화면 단위(dvh/dvw)로 잡았습니다. 그래서 X가 둥근 모서리에 걸려 잘 눌리지 않았습니다.

- 돌린 팝업의 크기를 **실제로 보이는 화면 크기**를 재서 맞춥니다.
- 돌린 상태의 X를 화면 가장자리에서 16px 이상 안쪽으로 띄웠습니다.
- 확대·축소 도구 줄에 **`닫기` 버튼**을 추가했습니다. 어떤 방향에서도 가운데 도구 줄에서 바로 닫을 수 있습니다.

### 2. 세로 보기 후 다시 가로 보기로 돌아갈 수 없던 문제

이전의 `세로 보기` 버튼은 한 번 누르면 사라졌습니다. 이제 휴대폰·태블릿에서는 전환 버튼이 항상 보입니다.

| 지금 보이는 모양 | 버튼 | 누르면 |
|---|---|---|
| 가로 | `세로 보기` | 세로 모양으로 바뀜 |
| 세로 | `가로 보기` | 가로 모양으로 바뀜 |

- 기기를 실제로 돌리면 이전처럼 기기 방향을 따르고, 그 상태에서도 버튼으로 다시 바꿀 수 있습니다.
- 전환할 때마다 배율은 새 화면에 맞춘 100%로 돌아갑니다.
- 닫았다가 세로 상태에서 다시 열면 이전처럼 가로 모양으로 시작합니다.
- PC 브라우저에는 이 버튼이 나오지 않습니다.

## 함께 넣은 개선

- **같은 날 복사본 번호**: 같은 이름이 이미 있으면 `2026/11/29 (2)`, `(3)`처럼 비어 있는 번호를 붙여 제안합니다. 템플릿 저장 이름은 바뀌지 않습니다.
- **iPad Safari 자동 검사**: Playwright에 iPad Pro 11(WebKit) 검사 프로젝트 `ipad`를 추가했습니다. 크롬 계열 검사로는 잡히지 않던 Safari 화면 문제를 확인합니다. GitHub의 Check 워크플로도 WebKit을 설치합니다.
- **GitHub Actions 경고 제거**: Node.js 20 지원 종료 경고가 나던 구성 요소를 Node 24용 최신 버전으로 올렸습니다 (checkout v7, setup-node v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5).
- **지난 안내문 추가**: README가 가리키지만 저장소에 없던 `UPDATE_STAGE.md`, `UPDATE_COUNTS.md`, `UPDATE_MOBILE.md`, `UPDATE_OVERVIEW.md`, `UPDATE_LANDSCAPE.md`를 넣었습니다. 개인 컴퓨터 경로는 `업데이트 폴더 경로`로 바꿨습니다.

## 교체·추가 파일

1. `src/components/StageOverview.tsx` — 도구 줄 닫기·전환 버튼
2. `src/components/ui.tsx` — 돌린 팝업을 실제 화면 크기에 맞춤
3. `src/hooks/useOverviewOrientation.ts` — 가로/세로 전환 상태
4. `src/styles.css` — 돌린 상태의 X 여백
5. `src/domain/copyName.ts`, `src/domain/copyName.test.ts` — 복사본 번호
6. `src/app/App.tsx`, `src/components/LibraryDialog.tsx` — 복사본 번호 적용
7. `e2e/ipad.spec.ts` (추가), `e2e/landscapeView.spec.ts`, `e2e/copyName.spec.ts` — 브라우저 테스트
8. `playwright.config.ts` — iPad(WebKit) 검사 프로젝트
9. `.github/workflows/check.yml`, `.github/workflows/deploy.yml` — Actions 버전
10. `README.md`, `UPDATE_IPAD.md`(이 안내), `UPDATE_STAGE.md`, `UPDATE_COUNTS.md`, `UPDATE_MOBILE.md`, `UPDATE_OVERVIEW.md`, `UPDATE_LANDSCAPE.md`

## 터미널 적용

이 업데이트 폴더(`orchestra-ipad-update`)의 위치를 `UPDATE_DIR`에 넣고, **GitHub에 연결된 기존 프로젝트 폴더**에서 실행합니다. 먼저 `git status`로 올바른 저장소인지, 따로 수정 중인 파일이 없는지 확인하세요.

```bash
UPDATE_DIR="업데이트 폴더 경로/orchestra-ipad-update"

cp -R "$UPDATE_DIR/src/." ./src/
cp -R "$UPDATE_DIR/e2e/." ./e2e/
cp -R "$UPDATE_DIR/.github/." ./.github/
cp "$UPDATE_DIR/playwright.config.ts" ./playwright.config.ts
cp "$UPDATE_DIR/"*.md ./
```

새 npm 패키지는 없습니다. 브라우저 테스트를 돌리려면 WebKit이 필요합니다.

```bash
npm ci --include=dev
npx playwright install chromium webkit
```

검사:

```bash
npm test
npm run build
npm run test:e2e
```

검사가 성공하면 업로드합니다. `.github/workflows` 파일을 바꾸므로 GitHub 로그인에 workflow 권한이 있어야 합니다 (`gh auth login`으로 로그인했다면 기본 포함).

```bash
git add src e2e .github playwright.config.ts README.md UPDATE_*.md
git commit -m "Fix iPad overview close button and add landscape/portrait toggle"
git push
```

GitHub **Actions → Deploy GitHub Pages → Run workflow**를 최신 main 브랜치로 새로 실행합니다. Supabase 온라인 모드에서는 demo 체크를 해제하세요. 배포 후 iPad에서 새로고침하고, 세로로 든 상태에서 전체 보기 → X·닫기 → 세로 보기 → 가로 보기 순서로 확인하세요.

**Supabase SQL이나 환경변수 변경은 필요 없습니다.**

## 검증

- 단위·저장·권한 테스트 125개 통과 (복사본 번호 테스트 2개 추가)
- TypeScript 및 프로덕션 빌드 통과
- 브라우저 테스트 47개 통과: PC·Android 에뮬레이션 43개 + iPad Pro 11 Safari(WebKit) 4개 (환경 전용 7개는 해당하지 않는 환경에서 제외)
- 수정 전 코드로 iPad 검사를 돌렸을 때 돌린 상태의 X가 화면 가장자리에서 3px 거리라 실패하는 것을 확인했고, 수정 후 16px 이상으로 통과
- iPad 세로/가로 시작, 세로 보기 ⇄ 가로 보기 왕복 2회, 열어 둔 채 기기 회전, 두 닫기 버튼, 사진·하단 수량이 화면 안에 들어오는지 확인
- 같은 날 세 번 복사 시 `2026/11/29`, `2026/11/29 (2)`, `2026/11/29 (3)` 확인

브라우저 검사는 에뮬레이션입니다. iPad 실제 기기에서의 최종 확인은 배포 후 필요합니다.
