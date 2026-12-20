import { describe, expect, it } from 'vitest';
import { alignItems, createsOverlap, itemsOverlap, moveItems, seatPoint } from './align';
import { createEmptyLayoutData } from './layoutOps';
import type { LayoutData, SetKind, StageItem } from './types';

const item = (id: string, x: number, y: number, kind: SetKind = 'chair_only', extra: Partial<StageItem> = {}): StageItem =>
  ({ id, kind, x, y, rotation: 0, instrumentId: null, partId: null, ...extra });
const layout = (...items: StageItem[]): LayoutData => ({ ...createEmptyLayoutData(), items });
const at = (d: LayoutData) => d.items.map((i) => [i.x, i.y]);

describe('alignItems', () => {
  it('가로·세로 한 줄은 한 축만 평균으로 맞추고 고르지 않은 세트는 두지 않는다', () => {
    const d = layout(item('a', 100, 90), item('b', 300, 110), item('c', 500, 130), item('z', 700, 700));
    expect(at(alignItems(d, ['a', 'b', 'c'], 'row'))).toEqual([[100, 110], [300, 110], [500, 110], [700, 700]]);
    expect(at(alignItems(d, ['a', 'b', 'c'], 'column'))).toEqual([[300, 90], [300, 110], [300, 130], [700, 700]]);
    expect(alignItems(d, ['a', 'b', 'c'], 'row').items[3]).toBe(d.items[3]);
  });
  it('보면대가 있는 세트와 의자만 있는 세트는 의자끼리 줄을 맞추고 방향은 유지한다', () => {
    const d = layout(item('a', 100, 200, 'stand_2chairs'), item('b', 300, 240), item('c', 500, 210, 'stand_1chair', { rotation: 180 }), item('t', 700, 220, 'tallchair_1stand'));
    const r = alignItems(d, ['a', 'b', 'c', 't'], 'row');
    const ys = r.items.map((i) => seatPoint(i).y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1);
    expect(r.items.map((i) => i.rotation)).toEqual([0, 0, 180, 0]);
    expect(alignItems(r, ['a', 'b', 'c', 't'], 'row')).toBe(r);
  });
  it('비스듬히 한 줄은 가장 먼 두 세트를 두고 사이를 직선 위로 옮긴다', () => {
    const d = layout(item('m', 180, 220), item('a', 0, 0), item('b', 400, 400));
    expect(at(alignItems(d, ['m', 'a', 'b'], 'line'))).toEqual([[200, 200], [0, 0], [400, 400]]);
  });
  it('간격 똑같이는 양 끝을 두고 줄에서 벗어난 거리는 유지한다', () => {
    const d = layout(item('a', 0, 0), item('b', 50, 10), item('c', 100, 0), item('e', 600, 0));
    expect(at(alignItems(d, ['a', 'b', 'c', 'e'], 'distribute'))).toEqual([[0, 0], [200, 10], [400, 0], [600, 0]]);
  });
  it('크기가 다르면 빈 간격을 같게 한다', () => {
    const d = layout(item('a', 0, 0), item('b', 300, 0, 'bench', { benchLength: 296 }), item('c', 420, 0), item('e', 1000, 0));
    const r = alignItems(d, ['a', 'b', 'c', 'e'], 'distribute').items;
    const gaps = [r[1].x - 150 - 24, r[2].x - 24 - (r[1].x + 150), 1000 - 24 - (r[2].x + 24)];
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
  });
  it('개수가 모자라거나 모두 같은 자리면 그대로 둔다', () => {
    const d = layout(item('a', 5, 5), item('b', 5, 5), item('c', 5, 5));
    expect(alignItems(d, ['a'], 'row')).toBe(d);
    expect(alignItems(d, ['a', 'b'], 'distribute')).toBe(d);
    expect(alignItems(d, ['a', 'b', 'c'], 'line')).toBe(d);
    expect(alignItems(d, ['a', 'b', 'c'], 'distribute')).toBe(d);
  });
});

describe('겹침과 이동', () => {
  it('회전한 외곽으로 겹침을 판단하고 새로 생긴 겹침만 알린다', () => {
    const bench = item('b', 0, 0, 'bench', { benchLength: 600, rotation: 45 });
    expect(itemsOverlap(bench, item('c', 180, -180))).toBe(false);
    expect(itemsOverlap(bench, item('c', 180, 180))).toBe(true);
    const d = layout(item('a', 100, 100), item('b', 100, 300));
    const r = alignItems(d, ['a', 'b'], 'row');
    expect(createsOverlap(d, r, ['a', 'b'])).toBe(true);
    expect(createsOverlap(r, r, ['a', 'b'])).toBe(false);
  });
  it('제자리 이동은 변경으로 기록하지 않는다', () => {
    const d = layout(item('a', 1, 2));
    expect(moveItems(d, [{ id: 'a', x: 1.2, y: 2 }])).toBe(d);
  });
});
