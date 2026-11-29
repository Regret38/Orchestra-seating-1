import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function data(page: Page) {
  await page.getByRole('button', { name: '출력·내보내기' }).click();
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON 내보내기', exact: true }).click();
  const result = JSON.parse(await readFile((await (await event).path())!, 'utf8'));
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  return result.layout.data;
}
async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(예시)');
  const before = await data(page);
  await page.getByRole('button', { name: '전체 보기', exact: true }).click();
  await expect(page.getByRole('dialog', { name: /^무대 전체 보기/ })).toBeVisible();
  return before;
}
async function fullFit(page: Page) {
  await expect(page.getByRole('status', { name: '전체 보기 배율' })).toHaveText('100%');
  await expect.poll(async () => page.getByTestId('overview-stage').evaluate((host: HTMLElement) => {
    const paper = host.querySelector('.overview-paper') as HTMLElement;
    const h = host.getBoundingClientRect(), p = paper.getBoundingClientRect();
    return p.left >= h.left - 1 && p.top >= h.top - 1 && p.right <= h.right + 1 && p.bottom <= h.bottom + 1 && Math.min(host.clientWidth - paper.offsetWidth, host.clientHeight - paper.offsetHeight) <= 9;
  })).toBe(true);
  await expect(page.locator('.overview-footer')).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByTestId('overview-stage').locator('canvas')).toBeInViewport({ ratio: 0.99 });
}

test('모바일 세로 화면에서 열어도 팝업은 가로로 시작하고 여백을 최소화한다', async ({ page, isMobile }) => {
  test.skip(!isMobile, '모바일 초기 가로 배치');
  await open(page);
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await expect(modal).toHaveClass(/modal-start-landscape/);
  const dimensions = await modal.evaluate((el: HTMLElement) => ({ width: el.clientWidth, height: el.clientHeight }));
  expect(dimensions.width).toBeGreaterThan(dimensions.height);
  await fullFit(page);
  // Address-bar sized height changes do not consume the initial landscape layout.
  await page.setViewportSize({ width: 412, height: 790 });
  await expect(modal).toHaveClass(/modal-start-landscape/);
  await fullFit(page);
  await page.getByRole('button', { name: '닫기', exact: true }).click();
});

test('가로로 돌린 뒤 세로로 돌아오면 현재 방향에 맞추고 확대도 유지한다', async ({ page, isMobile }) => {
  test.skip(!isMobile, '모바일 가로/세로 전환');
  const before = await open(page);
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await page.getByRole('button', { name: '전체 보기 확대', exact: true }).click();
  await page.setViewportSize({ width: 915, height: 412 });
  await expect(modal).not.toHaveClass(/modal-start-landscape/);
  await fullFit(page);
  await page.getByRole('button', { name: '전체 보기 확대', exact: true }).click();
  await page.setViewportSize({ width: 412, height: 839 });
  await expect(modal).not.toHaveClass(/modal-start-landscape/);
  const dimensions = await modal.evaluate((el: HTMLElement) => ({ width: el.clientWidth, height: el.clientHeight }));
  expect(dimensions.height).toBeGreaterThan(dimensions.width);
  await fullFit(page);
  const box = (await page.getByTestId('overview-stage').boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const points = (spread: number) => [{ x: x - spread, y, id: 1 }, { x: x + spread, y, id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(35) });
  for (let n = 1; n <= 8; n++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(35 + n * 6) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await expect.poll(async () => Number((await page.getByRole('status', { name: '전체 보기 배율' }).textContent())!.replace('%', ''))).toBeGreaterThan(200);
  await page.setViewportSize({ width: 915, height: 412 });
  await fullFit(page);
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  expect(await data(page)).toEqual(before);
});

test('세로 보기 ⇄ 가로 보기 버튼으로 전환하고 다시 열면 가로로 시작한다', async ({ page, isMobile }) => {
  test.skip(!isMobile, '회전 잠금 환경의 수동 세로 보기');
  await open(page);
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await page.getByRole('button', { name: '세로 보기', exact: true }).click();
  await expect(modal).not.toHaveClass(/modal-start-landscape/);
  await fullFit(page);
  // 세로 보기 후에도 가로 보기로 다시 돌아갈 수 있다.
  await page.getByRole('button', { name: '가로 보기', exact: true }).click();
  await expect(modal).toHaveClass(/modal-start-landscape/);
  await fullFit(page);
  await expect(page.getByRole('button', { name: '닫기', exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: '전체 보기 닫기', exact: true }).click();
  await expect(modal).toHaveCount(0);
  await page.getByRole('button', { name: '전체 보기', exact: true }).click();
  await expect(modal).toHaveClass(/modal-start-landscape/);
  await fullFit(page);
  await page.getByRole('button', { name: '닫기', exact: true }).click();
});

test('PC의 세로 창은 원래 창 방향으로 표시하고 사진을 자르지 않는다', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC 창 크기 검사');
  await page.setViewportSize({ width: 500, height: 900 });
  await open(page);
  await expect(page.getByRole('dialog', { name: /^무대 전체 보기/ })).not.toHaveClass(/modal-start-landscape/);
  await fullFit(page);
  await page.getByRole('button', { name: '닫기', exact: true }).click();
});
