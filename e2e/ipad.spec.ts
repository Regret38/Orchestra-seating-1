import { test, expect, type Page } from '@playwright/test';

async function openOverview(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(예시)');
  await page.getByRole('button', { name: '전체 보기', exact: true }).click();
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await expect(modal).toBeVisible();
  return modal;
}

/** 버튼이 화면 안에 있고, 둥근 모서리·홈 막대가 있는 가장자리에서 충분히 떨어져 있는지 */
async function expectReachable(page: Page, name: string, margin = 8) {
  const button = page.getByRole('button', { name, exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  const box = (await button.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(margin);
  expect(box.y).toBeGreaterThanOrEqual(margin);
  expect(vp.width - (box.x + box.width)).toBeGreaterThanOrEqual(margin);
  expect(vp.height - (box.y + box.height)).toBeGreaterThanOrEqual(margin);
}

async function fitsScreen(page: Page) {
  await expect(page.getByRole('status', { name: '전체 보기 배율' })).toHaveText('100%');
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await expect(modal).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator('.overview-footer')).toBeInViewport({ ratio: 0.99 });
}

test('iPad 세로: 돌린 전체 보기의 X와 닫기 버튼을 바로 누를 수 있다', async ({ page }) => {
  const modal = await openOverview(page);
  await expect(modal).toHaveClass(/modal-start-landscape/);
  await fitsScreen(page);
  // 돌린 상태에서 X는 실제 화면의 오른쪽 아래 모서리 쪽이라 둥근 모서리만큼 더 떨어져 있어야 한다.
  await expectReachable(page, '닫기', 16);
  await expectReachable(page, '전체 보기 닫기');
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  await expect(modal).toHaveCount(0);
  await openOverview(page);
  await page.getByRole('button', { name: '전체 보기 닫기', exact: true }).click();
  await expect(modal).toHaveCount(0);
});

test('iPad 세로: 세로 보기 ⇄ 가로 보기를 여러 번 오갈 수 있다', async ({ page }) => {
  const modal = await openOverview(page);
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: '세로 보기', exact: true }).click();
    await expect(modal).not.toHaveClass(/modal-start-landscape/);
    await fitsScreen(page);
    await expectReachable(page, '닫기');
    await page.getByRole('button', { name: '가로 보기', exact: true }).click();
    await expect(modal).toHaveClass(/modal-start-landscape/);
    await fitsScreen(page);
    await expectReachable(page, '닫기', 16);
  }
});

test('iPad 가로: 기기 방향을 따르고 세로 보기로도 바꿀 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 1194, height: 834 });
  const modal = await openOverview(page);
  await expect(modal).not.toHaveClass(/modal-start-landscape/);
  await fitsScreen(page);
  await expectReachable(page, '닫기');
  await page.getByRole('button', { name: '세로 보기', exact: true }).click();
  await expect(modal).toHaveClass(/modal-start-landscape/);
  const size = await modal.evaluate((el: HTMLElement) => ({ w: el.clientWidth, h: el.clientHeight }));
  expect(size.h).toBeGreaterThan(size.w);
  await fitsScreen(page);
  await expectReachable(page, '닫기');
  await page.getByRole('button', { name: '가로 보기', exact: true }).click();
  await expect(modal).not.toHaveClass(/modal-start-landscape/);
});

test('iPad: 열어 둔 채 기기를 돌리면 기기 방향을 따른다', async ({ page }) => {
  const modal = await openOverview(page);
  await expect(modal).toHaveClass(/modal-start-landscape/);
  await page.setViewportSize({ width: 1194, height: 834 });
  await expect(modal).not.toHaveClass(/modal-start-landscape/);
  await fitsScreen(page);
  await page.setViewportSize({ width: 834, height: 1194 });
  await expect(modal).not.toHaveClass(/modal-start-landscape/);
  await expect(page.getByRole('button', { name: '가로 보기', exact: true })).toBeVisible();
  await fitsScreen(page);
  await expectReachable(page, '닫기');
});
