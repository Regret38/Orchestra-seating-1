import { test, expect, type Page } from '@playwright/test';

const FIXED = new Date(2026, 10, 29, 10, 0, 0);

async function blank(page: Page, name: string) {
  await page.clock.setFixedTime(FIXED);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(예시)');
  await page.getByRole('button', { name: '배치 목록', exact: true }).click();
  await page.getByLabel('새 배치 이름').fill(name);
  await page.getByRole('button', { name: '빈 무대로 만들기' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}

test('현재 배치를 새 일정으로 복사하면 오늘 날짜가 기본 이름이다', async ({ page }) => {
  await blank(page, '원본 무대');
  await page.getByText('배치 정보', { exact: true }).click();
  let defaultValue = '';
  page.once('dialog', d => { defaultValue = d.defaultValue(); void d.accept(defaultValue); });
  await page.getByRole('button', { name: '현재 배치를 새 일정으로 복사' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2026/11/29');
  expect(defaultValue).toBe('2026/11/29');
});

test('배치 목록의 새 일정으로 복사도 오늘 날짜가 기본 이름이다', async ({ page }) => {
  await blank(page, '목록 원본');
  await page.getByRole('button', { name: '배치 목록', exact: true }).click();
  const card = page.locator('.layout-card', { hasText: '목록 원본' });
  let defaultValue = '';
  page.once('dialog', d => { defaultValue = d.defaultValue(); void d.accept(defaultValue); });
  await card.getByRole('button', { name: '새 일정으로 복사' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2026/11/29');
  expect(defaultValue).toBe('2026/11/29');
});

test('템플릿 저장은 기존 이름 방식을 유지한다', async ({ page }) => {
  await blank(page, '템플릿 원본');
  await page.getByText('배치 정보', { exact: true }).click();
  let defaultValue = '';
  page.once('dialog', d => { defaultValue = d.defaultValue(); void d.accept(defaultValue); });
  await page.getByRole('button', { name: '현재 배치를 새 템플릿으로 저장' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('템플릿 원본 기본 배치');
  expect(defaultValue).toBe('템플릿 원본 기본 배치');
});

test('같은 날 다시 복사하면 번호를 붙여 이름이 겹치지 않는다', async ({ page }) => {
  await blank(page, '번호 원본');
  await page.getByText('배치 정보', { exact: true }).click();
  page.once('dialog', d => void d.accept(d.defaultValue()));
  await page.getByRole('button', { name: '현재 배치를 새 일정으로 복사' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2026/11/29');
  page.once('dialog', d => void d.accept(d.defaultValue()));
  await page.getByRole('button', { name: '현재 배치를 새 일정으로 복사' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2026/11/29 (2)');
  await page.getByRole('button', { name: '배치 목록', exact: true }).click();
  page.once('dialog', d => void d.accept(d.defaultValue()));
  await page.locator('.layout-card', { hasText: '번호 원본' }).getByRole('button', { name: '새 일정으로 복사' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2026/11/29 (3)');
});
