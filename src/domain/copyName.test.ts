import { describe, expect, it } from 'vitest';
import { copyDateName, uniqueName } from './copyName';

describe('복사본 날짜 이름', () => {
  it('현지 날짜를 YYYY/MM/DD로 만든다', () => {
    expect(copyDateName(new Date(2026, 10, 29, 9, 30))).toBe('2026/11/29');
  });
  it('한 자리 월·일은 0을 붙인다', () => {
    expect(copyDateName(new Date(2027, 0, 5))).toBe('2027/01/05');
  });
  it('자정 직전·직후도 현지 날짜 기준이다', () => {
    expect(copyDateName(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026/12/31');
    expect(copyDateName(new Date(2027, 0, 1, 0, 0, 1))).toBe('2027/01/01');
  });
});

describe('같은 날 복사본 이름 번호', () => {
  it('겹치지 않으면 그대로 쓴다', () => {
    expect(uniqueName('2026/11/29', ['2026/11/28', '정기공연'])).toBe('2026/11/29');
  });
  it('겹치면 (2)부터 비어 있는 번호를 붙인다', () => {
    expect(uniqueName('2026/11/29', ['2026/11/29'])).toBe('2026/11/29 (2)');
    expect(uniqueName('2026/11/29', ['2026/11/29', '2026/11/29 (2)', ' 2026/11/29 (3) '])).toBe('2026/11/29 (4)');
    expect(uniqueName('2026/11/29', ['2026/11/29', '2026/11/29 (3)'])).toBe('2026/11/29 (2)');
  });
});
