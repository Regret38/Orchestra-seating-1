# 전체 보기 한 줄 도구 막대 패치

기존 프로젝트에 덮어쓰는 부분 업데이트입니다. iPad 전체 보기 패치(`Fix iPad overview close button and add landscape/portrait toggle`)까지 적용된 버전이 기준입니다. 기존 프로젝트 폴더를 삭제하지 마세요.

## 바뀌는 화면

전체 보기 위쪽은 이전에 두 줄이었습니다. 이번 패치에서 **한 줄**로 줄였습니다.

| | 이전 | 이후 |
|---|---|---|
| 1줄 | 제목 `무대 전체 보기 · 배치 이름` + X | 배치 이름 · 축소/배율/확대/맞춤 · 가로/세로 · 닫기 |
| 2줄 | 확대 도구 + 안내 글 (휴대폰에서는 안내 글이 한 줄 더) | 없음 |

도구 막대 높이는 43~47px입니다. 이전에는 위쪽에만 100px 안팎을 썼으므로, 그만큼 무대 그림이 커집니다.

### 휴대폰·iPad 화면별 동작

| 상황 | 도구 막대 |
|---|---|
| iPad 가로, 휴대폰 가로, 세로로 든 기기에서 돌린 가로 팝업 | 버튼 글자 함께 표시 |
| 휴대폰 세로 보기 등 팝업 폭 640px 이하 | 아이콘만 표시, 전환 버튼은 `가로`/`세로`만 짧게 표시 |
| 팝업 폭 330px 이하 | 배치 이름 숨김 |

- 화면 크기가 아니라 **팝업의 실제 폭**을 기준으로 판단합니다. 그래서 90도 돌린 팝업에서도 맞게 바뀝니다.
- 세로로 든 기기에서 돌린 팝업의 `닫기`는 실제 화면 아래쪽 모서리에서 28px 떨어져 있어 둥근 모서리에 걸리지 않습니다.
- 사용법 안내(‘보기 전용 · 끌어서 이동 · 두 손가락으로 확대·축소’, PC는 ‘휠로’)는 열 때 그림 위에 3.5초쯤 보였다가 사라집니다. 그림을 만지면 바로 사라집니다.
- Esc 키로 닫기, 확대·축소·이동, 가로/세로 전환, 하단 수량 표시는 이전과 같습니다. 화면 읽기 프로그램에는 팝업 이름 ‘무대 전체 보기 · 배치 이름’이 그대로 전달됩니다.

## 교체·추가 파일

1. `src/components/StageOverview.tsx` — 한 줄 도구 막대, 사용법 안내
2. `src/components/ui.tsx` — 제목 줄 없는 팝업 모드(`bare`)
3. `src/styles.css` — 도구 막대 배치와 폭별 표시
4. `e2e/ipad.spec.ts`, `e2e/landscapeView.spec.ts` — 휴대폰·iPad 한 줄 막대 검사
5. `README.md`, `UPDATE_COMPACT.md`(이 안내)

## 터미널 적용

이 업데이트 폴더(`orchestra-compact-update`)의 위치를 `UPDATE_DIR`에 넣고, **GitHub에 연결된 기존 프로젝트 폴더**에서 실행합니다. 먼저 `git status`로 올바른 저장소인지 확인하세요.

```bash
UPDATE_DIR="업데이트 폴더 경로/orchestra-compact-update"

cp -R "$UPDATE_DIR/src/." ./src/
cp -R "$UPDATE_DIR/e2e/." ./e2e/
cp "$UPDATE_DIR/README.md" ./README.md
cp "$UPDATE_DIR/UPDATE_COMPACT.md" ./UPDATE_COMPACT.md
```

새 npm 패키지는 없습니다. 검사:

```bash
npm test
npm run build
npm run test:e2e
```

업로드:

```bash
git add src e2e README.md UPDATE_COMPACT.md
git commit -m "Merge overview header into a single compact toolbar"
git push
```

GitHub **Actions → Deploy GitHub Pages → Run workflow**를 최신 main으로 새로 실행합니다. Supabase 온라인 모드에서는 demo 체크를 해제하세요.

**Supabase SQL이나 환경변수 변경은 필요 없습니다.**

## 검증

- 단위·저장·권한 테스트 125개 통과
- TypeScript 및 프로덕션 빌드 통과
- 브라우저 테스트 49개 통과: PC·Android 에뮬레이션 + iPad Pro 11 Safari(WebKit) (환경 전용 8개는 해당하지 않는 환경에서 제외)
- 휴대폰(Android 세로·돌린 가로·실제 가로)과 iPad(세로·돌린 가로·실제 가로, 세로 보기 ⇄ 가로 보기 왕복)에서 제목 줄이 없고, 도구 막대가 50px 이하 한 줄이며, 모든 버튼이 화면 안에 있는지 확인
- 돌린 팝업의 `닫기`가 실제 화면 아래쪽 가장자리에서 20px 이상 떨어져 있는지 확인
- 사용법 안내가 떴다가 사라지는지, 사진과 하단 수량이 잘리지 않는지 확인
- iPhone 13·iPad Pro 11 Safari 화면을 캡처해 막대 높이(43~47px)와 배치를 눈으로 확인

브라우저 검사는 에뮬레이션입니다. 배포 후 실제 휴대폰과 iPad에서 확인하세요.
