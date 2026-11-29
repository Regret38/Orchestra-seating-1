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

/**
 * 이미 같은 이름의 배치가 있으면 " (2)", " (3)" …을 붙여 겹치지 않는 이름을 만든다.
 * 예: 2026/11/29 → 2026/11/29 (2)
 */
export function uniqueName(base: string, existingNames: Iterable<string>): string {
  const taken = new Set([...existingNames].map(n => n.trim()));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})`;
    if (!taken.has(candidate)) return candidate;
  }
}
