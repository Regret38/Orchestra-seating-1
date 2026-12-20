import { test, expect, type Page } from '@playwright/test';

async function openOverview(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(예시)');
  await page.getByRole('button', { name: '전체 보기', exact: true }).click();
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await expect(modal).toBeVisible();
  return modal;
}

/** 버튼이 화면 안에 있고 가장자리에 붙지 않았는지. 돌린 상태의 닫기는 실제 화면 아래쪽 모서리에서 충분히 떨어져야 한다. */
async function expectReachable(page: Page, name: string, bottomMargin = 4) {
  const button = page.getByRole('button', { name, exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  const box = (await button.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(4);
  expect(box.y).toBeGreaterThanOrEqual(4);
  expect(vp.width - (box.x + box.width)).toBeGreaterThanOrEqual(4);
  expect(vp.height - (box.y + box.height)).toBeGreaterThanOrEqual(bottomMargin);
}

/** 제목 줄 없이 도구 막대 한 줄만 있고, 그 높이가 작다. */
async function expectCompactBar(page: Page) {
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await expect(modal.locator('.modal-header')).toHaveCount(0);
  const bar = modal.locator('.overview-tools');
  const thickness = await bar.evaluate((el: HTMLElement) => el.offsetHeight);
  expect(thickness).toBeLessThanOrEqual(50);
  const tops = await bar.locator('button, .overview-zoom').evaluateAll(els => {
    // 한 줄이면 모든 버튼의 중심이 같은 선 위에 있다 (돌린 팝업은 화면에서 세로선)
    const c = els.map(el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const spread = (v: number[]) => Math.max(...v) - Math.min(...v);
    return [0, Math.min(spread(c.map(p => p.x)), spread(c.map(p => p.y)))];
  });
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
}

async function fitsScreen(page: Page) {
  await expect(page.getByRole('status', { name: '전체 보기 배율' })).toHaveText('100%');
  const modal = page.getByRole('dialog', { name: /^무대 전체 보기/ });
  await expect(modal).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator('.overview-footer')).toBeInViewport({ ratio: 0.99 });
}

test('iPad 세로: 제목 줄 없이 한 줄 도구 막대이고 닫기를 바로 누를 수 있다', async ({ page }) => {
  const modal = await openOverview(page);
  await expect(modal).toHaveClass(/modal-start-landscape/);
  await fitsScreen(page);
  await expectCompactBar(page);
  await expect(modal.locator('.overview-name')).toHaveText(await page.getByRole('heading', { level: 1 }).textContent() ?? '');
  // 돌린 상태에서 닫기는 실제 화면의 아래쪽 모서리 쪽이라 둥근 모서리보다 더 떨어져 있어야 한다.
  await expectReachable(page, '닫기', 20);
  await expect(modal.getByText('닫기', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '닫기', exact: true }).click();
  await expect(modal).toHaveCount(0);
});

test('iPad: 사용법 안내는 그림 위에 잠깐 떴다가 사라진다', async ({ page }) => {
  const modal = await openOverview(page);
  const hint = modal.locator('.overview-hint');
  await expect(hint).toBeVisible();
  await expect(hint).toHaveCount(0, { timeout: 6000 });
});

test('iPad 세로: 세로 보기 ⇄ 가로 보기를 여러 번 오갈 수 있다', async ({ page }) => {
  const modal = await openOverview(page);
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: '세로 보기', exact: true }).click();
    await expect(modal).not.toHaveClass(/modal-start-landscape/);
    await fitsScreen(page);
    await expectReachable(page, '닫기');
    await expectCompactBar(page);
    await page.getByRole('button', { name: '가로 보기', exact: true }).click();
    await expect(modal).toHaveClass(/modal-start-landscape/);
    await fitsScreen(page);
    await expectReachable(page, '닫기', 20);
    await expectCompactBar(page);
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

test('iPad: 탭으로 여러 개를 골라 한 줄로 맞춘다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(예시)');
  const read = () => page.evaluate(async () => {
    const ed = (await import('/src/state/editorStore.ts' as string)).useEditor.getState();
    const { view } = (await import('/src/state/viewStore.ts' as string)).useView.getState();
    const r = document.querySelector('[data-testid=stage]')!.getBoundingClientRect();
    return (ed.data.items as { x: number; y: number }[]).map(i => ({ x: i.x, y: i.y, sx: r.x + view.x + i.x * view.scale, sy: r.y + view.y + i.y * view.scale }));
  });
  await page.evaluate(async () => {
    const { useEditor } = await import('/src/state/editorStore.ts' as string);
    const { useView } = await import('/src/state/viewStore.ts' as string);
    useEditor.getState().commit((d: object) => ({ ...d, items: [[200, 200], [700, 300], [1300, 400]].map(([x, y], i) => ({ id: `t${i}`, kind: 'chair_only', x, y, rotation: 0, instrumentId: null, partId: null })) }), null);
    const d = useEditor.getState().data;
    useView.getState().fitTo(d.items, d.stage);
  });
  await page.getByRole('button', { name: '여러 개 선택', exact: true }).click();
  await page.getByTestId('stage').scrollIntoViewIfNeeded();
  for (const i of [0, 1, 2]) { const p = (await read())[i]; await page.touchscreen.tap(p.sx, p.sy); await expect(page.locator('.align-bar strong')).toHaveText(`${i + 1}개 선택`); }
  await page.getByRole('button', { name: '가로 한 줄' }).tap();
  expect((await read()).map(p => [p.x, p.y])).toEqual([[200, 300], [700, 300], [1300, 300]]);
});
