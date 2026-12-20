import { getSetGeometry, type Rect } from './sets';
import type { LayoutData, StageItem } from './types';

export interface Point { x: number; y: number }
export interface Move extends Point { id: string }
export type AlignMode = 'row' | 'column' | 'line' | 'distribute';

const geometry = (it: StageItem) => getSetGeometry(it.kind, it.benchLength, it.objectWidth, it.objectHeight);
const center = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/**
 * 세트 중심에서 '앉는 자리' 중심까지의 거리(회전 반영).
 * 보면대가 있는 세트와 의자만 있는 세트를 섞어도 의자끼리 한 줄이 되게 한다.
 * 의자가 없는 보면대·기타 물체는 세트 중심을 쓴다.
 */
export function seatOffset(item: StageItem): Point {
  const g = geometry(item);
  const seats = [...g.chairs, ...(g.bench ? [g.bench] : []), ...(g.tallChair ? [g.tallChair] : [])].map(center);
  if (!seats.length) return { x: 0, y: 0 };
  const lx = seats.reduce((s, p) => s + p.x, 0) / seats.length;
  const ly = seats.reduce((s, p) => s + p.y, 0) / seats.length;
  const rad = (item.rotation * Math.PI) / 180;
  return { x: lx * Math.cos(rad) - ly * Math.sin(rad), y: lx * Math.sin(rad) + ly * Math.cos(rad) };
}

export function seatPoint(item: StageItem): Point {
  const o = seatOffset(item);
  return { x: item.x + o.x, y: item.y + o.y };
}

/** 가장 멀리 떨어진 두 점 */
function farthestPair(points: Point[]): [number, number] {
  let best: [number, number] = [0, 0];
  let max = 0;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
    if (d > max) { max = d; best = [i, j]; }
  }
  return best;
}

/** 고른 세트의 위치만 바꾼다. 방향·이름표·순서는 그대로 둔다. 바뀐 것이 없으면 같은 객체를 돌려준다. */
export function alignItems(data: LayoutData, ids: readonly string[], mode: AlignMode): LayoutData {
  const wanted = new Set(ids);
  const items = data.items.filter((i) => wanted.has(i.id));
  if (items.length < (mode === 'distribute' ? 3 : 2)) return data;
  const seats = items.map(seatPoint);
  const mean = (k: 'x' | 'y') => Math.round(seats.reduce((s, p) => s + p[k], 0) / seats.length);
  let targets: Point[];
  if (mode === 'row') {
    const y = mean('y');
    targets = seats.map((p) => ({ x: p.x, y }));
  } else if (mode === 'column') {
    const x = mean('x');
    targets = seats.map((p) => ({ x, y: p.y }));
  } else {
    const [a, b] = farthestPair(seats);
    if (a === b) return data; // 모두 같은 자리면 줄의 방향을 정할 수 없다
    const length = Math.hypot(seats[b].x - seats[a].x, seats[b].y - seats[a].y);
    const d = { x: (seats[b].x - seats[a].x) / length, y: (seats[b].y - seats[a].y) / length };
    const along = seats.map((p) => (p.x - seats[a].x) * d.x + (p.y - seats[a].y) * d.y);
    if (mode === 'line') {
      targets = seats.map((p, i) => (i === a || i === b ? p : { x: seats[a].x + d.x * along[i], y: seats[a].y + d.y * along[i] }));
    } else {
      const order = items.map((_, i) => i).filter((i) => i !== a && i !== b).sort((i, j) => along[i] - along[j]);
      const sizes = items.map((it) => geometry(it).footprint);
      const same = sizes.every((s) => s.w === sizes[0].w && s.h === sizes[0].h);
      // 크기가 같으면 중심 간격을, 섞여 있으면(장의자 등) 세트 사이의 빈 간격을 같게 한다
      const extent = items.map((it, i) => {
        if (same) return { lo: 0, hi: 0 };
        const rad = (it.rotation * Math.PI) / 180;
        const half = (Math.abs(d.x * Math.cos(rad) + d.y * Math.sin(rad)) * sizes[i].w + Math.abs(-d.x * Math.sin(rad) + d.y * Math.cos(rad)) * sizes[i].h) / 2;
        const o = seatOffset(it);
        const shift = -(o.x * d.x + o.y * d.y);
        return { lo: shift - half, hi: shift + half };
      });
      const used = order.reduce((s, i) => s + extent[i].hi - extent[i].lo, 0);
      const gap = (length + extent[b].lo - extent[a].hi - used) / (items.length - 1);
      const next = [...along];
      let edge = extent[a].hi;
      for (const i of order) {
        next[i] = edge + gap - extent[i].lo;
        edge = next[i] + extent[i].hi;
      }
      targets = seats.map((p, i) => ({ x: p.x + d.x * (next[i] - along[i]), y: p.y + d.y * (next[i] - along[i]) }));
    }
  }
  return moveItems(data, items.map((it, i) => ({ id: it.id, x: it.x + targets[i].x - seats[i].x, y: it.y + targets[i].y - seats[i].y })));
}

/** 여러 세트의 위치를 한 번에 바꾼다. */
export function moveItems(data: LayoutData, moves: readonly Move[]): LayoutData {
  const byId = new Map(moves.map((m) => [m.id, m]));
  let changed = false;
  const items = data.items.map((it) => {
    const m = byId.get(it.id);
    if (!m) return it;
    const x = Math.round(m.x) || 0, y = Math.round(m.y) || 0;
    if (x === it.x && y === it.y) return it;
    changed = true;
    return { ...it, x, y };
  });
  return changed ? { ...data, items } : data;
}

/** 회전한 외곽끼리 겹치는지. 살짝 닿는 정도(tolerance)는 겹침으로 보지 않는다. */
export function itemsOverlap(a: StageItem, b: StageItem, tolerance = 6): boolean {
  const fa = geometry(a).footprint, fb = geometry(b).footprint;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.hypot(dx, dy) > (Math.hypot(fa.w, fa.h) + Math.hypot(fb.w, fb.h)) / 2) return false;
  const axes = (it: StageItem) => {
    const r = (it.rotation * Math.PI) / 180;
    return [{ x: Math.cos(r), y: Math.sin(r) }, { x: -Math.sin(r), y: Math.cos(r) }];
  };
  const ua = axes(a), ub = axes(b);
  const reach = (f: { w: number; h: number }, u: Point[], n: Point) =>
    (Math.abs(u[0].x * n.x + u[0].y * n.y) * f.w + Math.abs(u[1].x * n.x + u[1].y * n.y) * f.h) / 2;
  return [...ua, ...ub].every((n) => reach(fa, ua, n) + reach(fb, ub, n) - Math.abs(dx * n.x + dy * n.y) > tolerance);
}

/** 옮긴 세트가 전에는 겹치지 않던 세트와 새로 겹쳤는지 */
export function createsOverlap(before: LayoutData, after: LayoutData, ids: readonly string[]): boolean {
  const old = new Map(before.items.map((i) => [i.id, i]));
  const moved = new Set(ids);
  return after.items.some((a) => moved.has(a.id) && after.items.some((b) => {
    if (a.id === b.id || !itemsOverlap(a, b)) return false;
    const oa = old.get(a.id), ob = old.get(b.id);
    return !oa || !ob || !itemsOverlap(oa, ob);
  }));
}
