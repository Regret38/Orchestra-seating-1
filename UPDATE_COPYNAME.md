# 복사본 이름 날짜 자동 지정 패치

기존 프로젝트에 덮어쓰는 부분 업데이트입니다. 모바일 전체 보기 가로 시작 패치(`Start mobile overview in landscape and fit both orientations`)까지 적용된 버전을 기준으로 만들었습니다. 기존 프로젝트 폴더를 삭제하지 마세요.

## 바뀌는 동작

배치를 새 일정으로 복사할 때 이름 입력 칸의 기본값이 `원래 이름 사본`에서 **복사한 날짜**(`YYYY/MM/DD`)로 바뀝니다.

| 버튼 | 이전 기본 이름 | 바뀐 기본 이름 (예: 2026년 11월 29일) |
|---|---|---|
| 배치 정보 → 현재 배치를 새 일정으로 복사 | `무대 이름 사본` | `2026/11/29` |
| 배치 목록 → 새 일정으로 복사 | `무대 이름 사본` | `2026/11/29` |
| 저장 실패 안내 → 새 배치로 저장 | `무대 이름 사본` | `2026/11/29` |
| 배치 정보 → 현재 배치를 새 템플릿으로 저장 | `무대 이름 기본 배치` | 변경 없음 |

- 이름 입력 칸은 그대로 뜹니다. 확인만 누르면 날짜 이름으로 만들어지고, 원하면 칸에서 고칠 수 있습니다.
- 날짜는 사용하는 기기의 현지 날짜입니다. 한 자리 월·일은 앞에 0을 붙입니다 (`2027/01/05`).
- 같은 날 여러 번 복사하면 같은 이름이 여러 개 생길 수 있습니다.
- 복사본의 무대 내용, 날짜 필드, 저장 방식은 이전과 같습니다. 이미 있는 배치의 이름은 바뀌지 않습니다.

## 교체·추가 파일

1. `src/domain/copyName.ts` (추가) — 날짜 이름 생성
2. `src/domain/copyName.test.ts` (추가) — 단위 테스트
3. `src/app/App.tsx` — 편집 화면의 복사 기본 이름
4. `src/components/LibraryDialog.tsx` — 배치 목록의 복사 기본 이름
5. `e2e/copyName.spec.ts` (추가) — 브라우저 테스트
6. `README.md`
7. `UPDATE_COPYNAME.md` (이 안내)

## 터미널 적용

이 업데이트 폴더(`orchestra-copyname-update`)의 위치를 `UPDATE_DIR`에 넣고, **GitHub에 연결된 기존 프로젝트 폴더**에서 실행합니다. `git status`로 올바른 저장소인지, 따로 수정 중인 파일이 없는지 먼저 확인하세요.

```bash
UPDATE_DIR="업데이트 폴더 경로/orchestra-copyname-update"

cp -R "$UPDATE_DIR/src/." ./src/
cp -R "$UPDATE_DIR/e2e/." ./e2e/
cp "$UPDATE_DIR/README.md" ./README.md
cp "$UPDATE_DIR/UPDATE_COPYNAME.md" ./UPDATE_COPYNAME.md
```

새 npm 패키지는 없습니다. 도구가 설치되어 있지 않으면 먼저 `npm ci --include=dev`를 실행합니다.

검사:

```bash
npm test
npm run build
```

검사가 성공하면 업로드합니다.

```bash
git add src e2e README.md UPDATE_COPYNAME.md
git commit -m "Name copied layouts with the copy date"
git push
```

GitHub **Actions → Deploy GitHub Pages → Run workflow**를 최신 main 브랜치로 새로 실행합니다. Supabase 온라인 모드에서는 demo 체크를 해제하세요. 배포 후 새로고침하고 다른 사용자에게도 새로고침을 알려 주세요.

**Supabase SQL이나 환경변수 변경은 필요 없습니다.**

## 검증

- 단위·저장·권한 테스트 123개 통과 (날짜 이름 테스트 3개 추가)
- TypeScript 및 프로덕션 빌드 통과
- PC·모바일 에뮬레이션 브라우저 테스트 41개 통과 (새 테스트 6개 포함, 환경 전용 7개는 해당하지 않는 환경에서 제외)
- 날짜를 2026-11-29로 고정한 브라우저에서 두 복사 버튼의 기본 이름과 실제로 만들어진 배치 이름이 `2026/11/29`인지 확인
- 템플릿 저장은 기존 `원래 이름 기본 배치`를 유지하는지 확인

실제 GitHub 업로드와 사이트 배포는 수행하지 않았습니다.
