import { test, expect, type Page } from '@playwright/test';

type P = { x: number; y: number };
/** 개발 서버의 상태 모듈을 직접 읽어 세트의 화면 위치와 저장될 좌표를 함께 확인한다 */
const state = (page: Page) => page.evaluate(async () => {
  const ed = (await import('/src/state/editorStore.ts' as string)).useEditor.getState();
  const { view } = (await import('/src/state/viewStore.ts' as string)).useView.getState();
  const r = document.querySelector('[data-testid=stage]')!.getBoundingClientRect();
  return {
    items: (ed.data.items as { id: string; x: number; y: number; rotation: number }[]).map(i => ({ id: i.id, x: i.x, y: i.y, rotation: i.rotation, sx: r.x + view.x + i.x * view.scale, sy: r.y + view.y + i.y * view.scale })),
    ids: ed.selectedIds as string[], past: ed.past.length as number, scale: view.scale as number, scroll: scrollY,
  };
});
const settle = (page: Page) => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
async function seed(page: Page, points: P[]) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(예시)');
  await page.evaluate(async (pts) => {
    const { useEditor } = await import('/src/state/editorStore.ts' as string);
    const { useView } = await import('/src/state/viewStore.ts' as string);
    const s = useEditor.getState();
    s.commit((d: object) => ({ ...d, items: pts.map((p, i) => ({ id: `t${i}`, kind: 'chair_only', x: p.x, y: p.y, rotation: i * 10, instrumentId: null, partId: null })) }), null);
    const d = useEditor.getState().data;
    useView.getState().fitTo(d.items, d.stage);
  }, points);
  await page.getByTestId('stage').scrollIntoViewIfNeeded();
  await settle(page);
}
const press = async (page: Page, i: number, mobile: boolean, shift = false) => {
  const p = (await state(page)).items[i];
  if (mobile) await page.touchscreen.tap(p.sx, p.sy);
  else { if (shift) await page.keyboard.down('Shift'); await page.mouse.click(p.sx, p.sy); if (shift) await page.keyboard.up('Shift'); }
  await settle(page);
};
const xy = (s: Awaited<ReturnType<typeof state>>) => s.items.map(i => [i.x, i.y]);
const POINTS = [{ x: 200, y: 200 }, { x: 420, y: 260 }, { x: 900, y: 320 }, { x: 1300, y: 420 }];

test('여러 개 선택 버튼으로 고르고 정렬하고 한 번에 되돌린다', async ({ page, isMobile }) => {
  await seed(page, POINTS);
  await page.getByRole('button', { name: '여러 개 선택', exact: true }).click();
  await expect(page.getByRole('button', { name: '가로 한 줄' })).toBeDisabled();
  await page.getByTestId('stage').scrollIntoViewIfNeeded();
  for (const i of [0, 1, 2, 3]) await press(page, i, isMobile);
  expect((await state(page)).ids).toHaveLength(4);
  await press(page, 3, isMobile); // 다시 누르면 빠진다
  expect((await state(page)).ids).toEqual(['t0', 't1', 't2']);
  await expect(page.locator('.align-bar strong')).toHaveText('3개 선택');
  const before = await state(page);
  expect(xy(before)).toEqual(POINTS.map(p => [p.x, p.y])); // 고르는 동안 움직이지 않는다
  await page.getByRole('button', { name: '가로 한 줄' }).click();
  expect(xy(await state(page))).toEqual([[200, 260], [420, 260], [900, 260], [1300, 420]]);
  await page.getByRole('button', { name: '간격 똑같이' }).click();
  const after = await state(page);
  expect(xy(after)).toEqual([[200, 260], [550, 260], [900, 260], [1300, 420]]);
  expect(after.items.map(i => i.rotation)).toEqual([0, 10, 20, 30]);
  await page.getByRole('button', { name: '실행 취소' }).click();
  await page.getByRole('button', { name: '실행 취소' }).click();
  expect(xy(await state(page))).toEqual(xy(before));
  // 한곳에 겹치면 알리고 되돌릴 수 있다
  await page.getByRole('button', { name: '세로 한 줄' }).click();
  await page.getByRole('button', { name: '가로 한 줄' }).click();
  await expect(page.locator('.align-bar [role=alert]')).toContainText('세트가 겹쳤어요');
  await page.getByRole('button', { name: '정렬 되돌리기' }).click();
  await expect(page.locator('.align-bar [role=alert]')).toHaveCount(0);
  await page.getByRole('button', { name: '선택 해제' }).click();
  expect((await state(page)).ids).toEqual([]);
});

test('PC: Shift+클릭·네모 선택·함께 이동', async ({ page, isMobile }) => {
  test.skip(isMobile, '마우스 전용');
  await seed(page, POINTS);
  await press(page, 0, false); await press(page, 1, false, true); await press(page, 2, false, true); await press(page, 2, false, true);
  let s = await state(page);
  expect(s.ids).toEqual(['t0', 't1']);
  const p = s.items[1];
  await page.mouse.move(p.sx, p.sy); await page.mouse.down(); await page.mouse.move(p.sx + 30, p.sy + 50, { steps: 5 }); await page.mouse.up();
  const m = await state(page);
  const dx = Math.round(30 / s.scale), dy = Math.round(50 / s.scale);
  expect(xy(m)).toEqual([[200 + dx, 200 + dy], [420 + dx, 260 + dy], [900, 320], [1300, 420]]);
  expect(m.past).toBe(s.past + 1);
  await press(page, 0, false); // 끌지 않고 누르면 그 세트 하나만
  expect((await state(page)).ids).toEqual(['t0']);
  await page.keyboard.press('Escape');
  s = await state(page);
  const c = s.items[2], e = s.items[3];
  await page.keyboard.down('Shift');
  await page.mouse.move(c.sx - 40, c.sy - 40); await page.mouse.down(); await page.mouse.move(e.sx + 25, e.sy + 25, { steps: 5 }); await page.mouse.up();
  await page.keyboard.up('Shift'); await settle(page);
  const r = await state(page);
  expect(r.ids).toEqual(['t2', 't3']);
  expect([r.items[0].sx, r.past]).toEqual([s.items[0].sx, s.past]); // 화면도 세트도 움직이지 않는다
  // 네모 선택 뒤에도 빈 곳 끌기는 화면 이동
  await page.mouse.move(c.sx - 40, c.sy - 40); await page.mouse.down(); await page.mouse.move(c.sx, c.sy - 10, { steps: 5 }); await page.mouse.up(); await settle(page);
  expect((await state(page)).items[0].sx).toBeCloseTo(r.items[0].sx + 40, 0);
});

test('순간이동 방지: 페이지를 내린 채 눌러도 제자리, 끌면 손이 움직인 만큼만', async ({ page, isMobile }) => {
  test.skip(isMobile, '마우스 전용');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('(예시)');
  await page.evaluate(() => document.fonts.ready); await settle(page);
  for (const move of [2, 40]) {
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '준비 수량', exact: true }).click();
    await page.evaluate(() => scrollTo(0, 99999)); await settle(page);
    const s = await state(page);
    expect(s.scroll).toBeGreaterThan(500); // 패널이 짧아지면 페이지가 밀리는 조건
    const t = s.items.filter(i => i.sy > 10).at(-1)!;
    await page.mouse.move(t.sx, t.sy); await page.mouse.down(); await settle(page);
    const d = await state(page);
    expect(d.scroll).toBe(s.scroll); // 누르는 동안 페이지가 밀리지 않는다
    await page.mouse.move(t.sx + move, t.sy); await page.mouse.up(); await settle(page);
    const a = await state(page);
    expect(a.ids).toHaveLength(1);
    const id = a.ids[0], b0 = s.items.find(i => i.id === id)!, b1 = a.items.find(i => i.id === id)!;
    expect(b1.y).toBe(b0.y);
    expect(b1.x).toBe(move < 4 ? b0.x : b0.x + Math.round(move / s.scale));
  }
});

test('순간이동 방지: 끄는 도중 페이지가 밀려도 손이 움직인 만큼만 옮긴다', async ({ page, isMobile }) => {
  test.skip(isMobile, '마우스 전용');
  await seed(page, POINTS);
  await page.evaluate(() => scrollTo(0, 60)); await settle(page);
  const s = await state(page), t = s.items[1];
  await page.mouse.move(t.sx, t.sy); await page.mouse.down(); await page.mouse.move(t.sx + 20, t.sy, { steps: 3 });
  await page.evaluate(() => scrollTo(0, 0)); await settle(page);
  await page.mouse.move(t.sx + 30, t.sy); await page.mouse.up();
  const a = (await state(page)).items[1];
  expect([a.x, a.y]).toEqual([t.x + Math.round(30 / s.scale), t.y]);
});

test('순간이동 방지: 버튼을 뗀 신호를 놓쳐도 커서를 따라다니지 않는다', async ({ page, isMobile }) => {
  test.skip(isMobile, '마우스 전용');
  await seed(page, POINTS);
  const t = (await state(page)).items[0];
  const send = (type: string, x: number, y: number, buttons: number) => page.evaluate(([type, x, y, buttons]) => {
    document.elementFromPoint(x as number, y as number)!.dispatchEvent(new MouseEvent(type as string, { bubbles: true, cancelable: true, clientX: x as number, clientY: y as number, button: 0, buttons: buttons as number }));
  }, [type, x, y, buttons] as const);
  for (const menu of [true, false]) {
    await send('mousedown', t.sx, t.sy, 1);
    if (menu) await send('contextmenu', t.sx, t.sy, 1);
    await send('mousemove', t.sx + 100, t.sy + 60, 0);
    await send('mousemove', t.sx + 180, t.sy + 90, 0);
    await send('mouseup', t.sx + 180, t.sy + 90, 0);
    expect(xy(await state(page))).toEqual(POINTS.map(p => [p.x, p.y]));
  }
});

test('휴대폰: 고른 세트를 함께 끌고, 두 번째 손가락이 닿으면 되돌린다', async ({ page, isMobile }) => {
  test.skip(!isMobile, '터치 전용');
  await seed(page, POINTS);
  await page.getByRole('button', { name: '여러 개 선택', exact: true }).click();
  await page.getByTestId('stage').scrollIntoViewIfNeeded();
  await press(page, 0, true); await press(page, 1, true);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, ...touchPoints: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints });
  const s = await state(page), t = s.items[0];
  await touch('touchStart', { x: t.sx, y: t.sy, id: 1 });
  for (let n = 1; n <= 5; n++) await touch('touchMove', { x: t.sx, y: t.sy + n * 8, id: 1 });
  await touch('touchEnd'); await settle(page);
  const m = await state(page), dy = Math.round(40 / s.scale);
  expect(xy(m)).toEqual([[200, 200 + dy], [420, 260 + dy], [900, 320], [1300, 420]]);
  expect(m.ids).toEqual(['t0', 't1']);
  const q = m.items[0];
  await touch('touchStart', { x: q.sx, y: q.sy, id: 1 });
  for (let n = 1; n <= 4; n++) await touch('touchMove', { x: q.sx, y: q.sy + n * 8, id: 1 });
  await touch('touchStart', { x: q.sx, y: q.sy + 32, id: 1 }, { x: q.sx + 80, y: q.sy + 32, id: 2 });
  await touch('touchEnd'); await settle(page);
  expect(xy(await state(page))).toEqual(xy(m));
  await cdp.detach();
});

test('열람자는 여러 개 선택과 정렬을 쓸 수 없다', async ({ page }) => {
  await seed(page, POINTS);
  await page.getByLabel('데모 권한').selectOption('viewer');
  await expect(page.getByRole('button', { name: '여러 개 선택', exact: true })).toBeDisabled();
  await expect(page.locator('.align-bar')).toHaveCount(0);
});
