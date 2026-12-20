# 여러 개 선택·한 줄 정렬, 순간이동 수정 패치

기존 프로젝트에 덮어쓰는 부분 업데이트입니다. 전체 보기 한 줄 도구 막대 패치(`Merge overview header into a single compact toolbar`)까지 적용된 버전이 기준입니다. 기존 프로젝트 폴더를 삭제하지 마세요.

## 새 기능

| 기능 | 사용법 |
|---|---|
| 여러 개 선택 | `여러 개 선택` 버튼을 켜고 세트를 누를 때마다 넣고 빼기. PC는 Shift+클릭, Shift+빈 곳 끌기도 가능 |
| 함께 이동 | 고른 세트 중 하나를 끌기 |
| 가로 한 줄 | 좌우 위치는 두고 높이를 평균으로 맞춤 |
| 세로 한 줄 | 위아래 위치는 두고 좌우를 평균으로 맞춤 |
| 비스듬히 한 줄 | 가장 먼 두 세트는 두고 나머지를 그 사이 직선 위로 옮김 (3개 이상) |
| 간격 똑같이 | 양 끝은 두고 사이 간격을 같게 함 (3개 이상) |

- 의자 위치를 기준으로 맞춥니다. 의자가 없는 보면대·기타 물체는 중심을 씁니다.
- 세트의 방향은 바꾸지 않으며, 실행 취소 한 번으로 되돌립니다.
- 크기가 다른 세트를 섞어 `간격 똑같이`를 누르면 세트 사이의 빈 간격을 같게 합니다.
- 정렬로 세트가 새로 겹치면 알려 주고 `정렬 되돌리기`를 표시합니다.

## 순간이동 문제의 원인과 수정

1. **페이지가 밀리는 경우**: 페이지를 아래로 내린 채 세트를 누르면 옆 패널 내용이 바뀌며 페이지가 짧아지고 화면이 밀렸습니다. 앱은 밀린 만큼 마우스가 움직였다고 계산했습니다. 예시 배치에서 1px 클릭만으로 (800, 890)의 세트가 (802, 20)으로 옮겨지는 것을 재현했습니다.
   - 손이 화면에서 실제로 움직인 거리만 계산합니다.
   - 누르는 동안에는 옆 패널과 아래 막대를 바꾸지 않습니다.
2. **버튼을 뗀 신호를 놓치는 경우**: 메뉴가 뜨는 등의 이유로 신호를 놓치면 세트가 커서를 계속 따라다녔습니다. 이제 버튼이 눌려 있지 않으면 즉시 멈춥니다.

함께 바뀐 동작:
- 마우스는 4px, 터치는 8px 이상 움직여야 끌기로 봅니다.
- 세트를 끄는 도중 두 번째 손가락이 닿으면 이동을 취소하고 원래 자리로 되돌립니다.

## 교체·추가 파일

1. `src/domain/align.ts`, `src/domain/align.test.ts` — 정렬·겹침 계산과 검사 (새 파일)
2. `src/components/AlignBar.tsx` — 정렬 막대 (새 파일)
3. `src/components/stage/StageCanvas.tsx`, `src/components/stage/SetNode.tsx` — 끌기 방식, 여러 개 선택
4. `src/state/editorStore.ts`, `src/app/App.tsx`, `src/styles.css`
5. `e2e/align.spec.ts`(새 파일), `e2e/ipad.spec.ts`
6. `README.md`, `UPDATE_ALIGN.md`(이 안내)

## 터미널 적용

이 업데이트 폴더(`orchestra-align-update`)의 위치를 `UPDATE_DIR`에 넣고, **GitHub에 연결된 기존 프로젝트 폴더**에서 실행합니다. 먼저 `git status`로 올바른 저장소인지 확인하세요.

```bash
UPDATE_DIR="업데이트 폴더 경로/orchestra-align-update"

cp -R "$UPDATE_DIR/src/." ./src/
cp -R "$UPDATE_DIR/e2e/." ./e2e/
cp "$UPDATE_DIR/README.md" ./README.md
cp "$UPDATE_DIR/UPDATE_ALIGN.md" ./UPDATE_ALIGN.md
```

새 npm 패키지는 없습니다. 검사:

```bash
npm test
npm run build
npm run test:e2e
```

업로드:

```bash
git add src e2e README.md UPDATE_ALIGN.md
git commit -m "Add multi-select alignment and fix sets jumping on click"
git push
```

GitHub **Actions → Deploy GitHub Pages → Run workflow**를 최신 main으로 새로 실행합니다. Supabase 온라인 모드에서는 demo 체크를 해제하세요.

**Supabase SQL이나 환경변수 변경은 필요 없습니다.**

## 검증

- 단위·저장·권한 테스트 133개 통과
- TypeScript 및 프로덕션 빌드 통과
- 브라우저 테스트 59개 통과: PC·Android 에뮬레이션 + iPad Pro 11 Safari(WebKit) (환경 전용 13개는 해당하지 않는 환경에서 제외)

브라우저 검사는 에뮬레이션입니다. 배포 후 실제 휴대폰과 iPad에서 확인하세요.
