/**
 * 복사본(새 일정) 기본 이름: 복사한 날의 기기 현지 날짜 "YYYY/MM/DD".
 * 예: 2026년 11월 29일에 복사하면 "2026/11/29".
 */
export function copyDateName(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}
