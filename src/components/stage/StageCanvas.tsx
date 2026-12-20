import { useEffect, useMemo, useRef, useState } from 'react';
import Konva from 'konva';
import { Layer, Rect, Stage } from 'react-konva';
import { resolveItemLabel, type CatalogIndex } from '../../domain/labels';
import { normalizeRotation } from '../../domain/sets';
import type { Move, Point } from '../../domain/align';
import { LABEL_OFFSET_LIMIT } from '../../domain/labelPlacement';
import { screenToLogical, clampScale, zoomAt } from '../../domain/viewport';
import type { LayoutData } from '../../domain/types';
import { useView } from '../../state/viewStore';
import { useCoarsePointer } from '../../hooks/useMediaQuery';
import { SetNode } from './SetNode';
import { GRID_STEP, StageBackground } from './StageBackground';

// 두 손가락 확대 중에도 터치 이벤트를 받도록
Konva.hitOnDragEnabled = true;

export interface StageCanvasProps {
  data: LayoutData;
  catalog: CatalogIndex;
  selectedIds: readonly string[];
  /** '여러 개 선택' 모드: 누를 때마다 선택에 넣고 뺀다 */
  multiSelect: boolean;
  editable: boolean;
  showGrid: boolean;
  snap: boolean;
  onSelect(ids: readonly string[]): void;
  onMoveEnd(moves: Move[]): void;
  /** 무대를 누르기 시작하거나 뗐을 때. 누르는 동안 화면 배치가 바뀌지 않게 하는 데 쓴다 */
  onPressChange(pressing: boolean): void;
  onRotateStart(id: string): void;
  onRotate(id: string, rotation: number): void;
  onRotateEnd(): void;
  labelMoveMode?: boolean;
  onLabelMoveEnd?(id: string, x: number, y: number): void;
}

/** 이만큼(화면 px) 움직이기 전에는 끌기가 아니라 누르기로 본다 */
const DRAG_THRESHOLD = { mouse: 4, touch: 8 };
/** 터치 뒤에 브라우저가 만들어 내는 가짜 마우스 이벤트를 무시하는 시간(ms) */
const GHOST_MOUSE_MS = 800;

/**
 * 세트·이름표 끌기.
 * 화면(브라우저 창) 기준으로 손이 실제 움직인 거리만 사용한다. 누르는 순간 페이지가
 * 스크롤되거나 캔버스 위치가 바뀌어도 세트가 다른 곳으로 튀지 않는다.
 */
interface Gesture {
  kind: 'items' | 'label';
  /** 터치 식별자. 마우스는 null */
  touchId: number | null;
  id: string;
  ids: string[];
  start: Point;
  /** 끄는 노드와 시작 위치 */
  nodes: { id: string; node: Konva.Node; x: number; y: number }[];
  /** 누른 세트 위치, 또는 이름표 중심의 시작 위치 */
  origin: Point;
  delta: Point;
  dragging: boolean;
  /** 끌지 않고 뗐을 때 적용할 선택 */
  onClick: readonly string[] | null;
}

/**
 * 대화형 무대 편집 화면 (Konva 캔버스)
 *
 * 조작 방식
 *  - 마우스: 세트를 끌면 이동, 빈 곳을 끌면 화면 이동, 휠로 확대·축소
 *            Shift+클릭으로 선택 추가·제외, Shift+빈 곳 끌기로 네모 선택
 *  - 터치: 세트를 탭해 선택 → 선택된 세트만 끌어서 이동
 *          빈 곳은 한 손가락으로 페이지 스크롤, 두 손가락으로 무대 이동·확대·축소
 *    (화면 이동과 세트 이동이 섞이지 않도록 구분)
 */
export function StageCanvas(props: StageCanvasProps) {
  const { data, catalog, selectedIds, editable, showGrid } = props;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const view = useView((s) => s.view);
  const size = useView((s) => s.size);
  const setView = useView((s) => s.setView);
  const setSize = useView((s) => s.setSize);
  const coarse = useCoarsePointer();

  const viewRef = useRef(view);
  viewRef.current = view;
  const propsRef = useRef(props);
  propsRef.current = props;

  const rotatingId = useRef<string | null>(null);
  const pinch = useRef<{ dist: number; center: { x: number; y: number } } | null>(null);
  const twoFingerGesture = useRef(false);
  const gesture = useRef<Gesture | null>(null);
  const marqueeStart = useRef<Point | null>(null);
  const [marquee, setMarquee] = useState<{ a: Point; b: Point } | null>(null);
  const lastTouch = useRef(-Infinity);
  const downClient = useRef<Point>({ x: 0, y: 0 });
  const downPos = useRef<{ x: number; y: number } | null>(null);
  const movedFar = useRef(false);

  // 컨테이너 크기 추적. 크기가 바뀌면 화면 가운데의 논리 지점을 유지한다.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = Math.max(1, Math.floor(el.clientWidth));
      const h = Math.max(1, Math.floor(el.clientHeight));
      const { size: prev, view: v } = useView.getState();
      if (prev.width === w && prev.height === h) return;
      const center = screenToLogical(v, { x: prev.width / 2, y: prev.height / 2 });
      setSize({ width: w, height: h });
      setView({ scale: v.scale, x: w / 2 - center.x * v.scale, y: h / 2 - center.y * v.scale });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [setSize, setView]);

  const labels = useMemo(() => {
    const m = new Map<string, ReturnType<typeof resolveItemLabel>>();
    for (const it of data.items) m.set(it.id, resolveItemLabel(it, catalog));
    return m;
  }, [data.items, catalog]);

  // 선택한 세트를 맨 위에 그린다
  const orderedItems = useMemo(() => {
    if (!selectedSet.size) return data.items;
    return [...data.items.filter((i) => !selectedSet.has(i.id)), ...data.items.filter((i) => selectedSet.has(i.id))];
  }, [data.items, selectedSet]);

  const pointerLogical = () => {
    const stage = stageRef.current;
    const p = stage?.getPointerPosition();
    return p ? screenToLogical(viewRef.current, p) : null;
  };

  const handleRotateMove = () => {
    const id = rotatingId.current;
    if (!id) return;
    const item = propsRef.current.data.items.find((i) => i.id === id);
    const p = pointerLogical();
    if (!item || !p) return;
    let deg = (Math.atan2(p.x - item.x, -(p.y - item.y)) * 180) / Math.PI;
    const step = propsRef.current.snap ? 15 : 1;
    deg = Math.round(deg / step) * step;
    // 90° 단위 근처에서는 살짝 붙임
    const near = Math.round(deg / 90) * 90;
    if (Math.abs(deg - near) <= 3) deg = near;
    propsRef.current.onRotate(id, normalizeRotation(deg));
  };

  const endRotate = () => {
    if (!rotatingId.current) return;
    rotatingId.current = null;
    propsRef.current.onRotateEnd();
  };

  const without = (ids: readonly string[], id: string) => ids.filter((i) => i !== id);

  const beginGesture = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>, g: Pick<Gesture, 'kind' | 'id' | 'ids' | 'origin' | 'onClick'>) => {
    const stage = stageRef.current;
    if (!stage || gesture.current) return;
    e.cancelBubble = true; // 화면 이동이 함께 시작되지 않게
    onPointerDownStage();
    const touch = 'touches' in e.evt ? e.evt.touches[0] : null;
    const point = touch ?? (e.evt as MouseEvent);
    const ids = new Set(g.ids);
    const nodes = g.kind === 'label'
      ? [{ id: g.id, node: e.currentTarget as Konva.Node }]
      : stage.find('.set').filter((n) => ids.has(n.id())).map((node) => ({ id: node.id(), node }));
    gesture.current = {
      ...g,
      touchId: touch ? touch.identifier : null,
      start: { x: point.clientX, y: point.clientY },
      nodes: nodes.map((n) => ({ ...n, x: n.node.x(), y: n.node.y() })),
      delta: { x: 0, y: 0 },
      dragging: false,
    };
    propsRef.current.onPressChange(true);
  };

  const moveGesture = (p: { clientX: number; clientY: number }) => {
    const g = gesture.current;
    if (!g) return;
    const dx = p.clientX - g.start.x, dy = p.clientY - g.start.y;
    if (!g.dragging) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < (g.touchId === null ? DRAG_THRESHOLD.mouse : DRAG_THRESHOLD.touch)) return;
      g.dragging = true;
      movedFar.current = true;
      const cur = propsRef.current.selectedIds;
      if (g.kind === 'items' && !g.ids.every((id) => cur.includes(id))) propsRef.current.onSelect(g.ids);
    }
    const { scale } = viewRef.current;
    let x = dx / scale, y = dy / scale;
    if (g.kind === 'items' && propsRef.current.snap) {
      // 누른 세트를 격자에 맞추고 나머지는 같은 거리만큼 따라간다
      const step = GRID_STEP / 2;
      x = Math.round((g.origin.x + x) / step) * step - g.origin.x;
      y = Math.round((g.origin.y + y) / step) * step - g.origin.y;
    }
    g.delta = { x, y };
    g.nodes.forEach((n) => n.node.position({ x: n.x + x, y: n.y + y }));
    stageRef.current?.batchDraw();
  };

  /** cancel: 두 손가락 제스처·시스템 중단처럼 이동 의도가 아닐 때 원래 자리로 되돌린다 */
  const finishGesture = (cancel = false) => {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    const p = propsRef.current;
    if (g.dragging) {
      // 화면 노드는 되돌리고 배치 데이터만 바꾼다. 새 위치는 React 가 다시 그린다.
      g.nodes.forEach((n) => n.node.position({ x: n.x, y: n.y }));
      stageRef.current?.batchDraw();
      if (!cancel && p.editable) {
        if (g.kind === 'items') p.onMoveEnd(g.nodes.map((n) => ({ id: n.id, x: Math.round(n.x + g.delta.x), y: Math.round(n.y + g.delta.y) })));
        else {
          const clamp = (n: number) => Math.max(-LABEL_OFFSET_LIMIT, Math.min(LABEL_OFFSET_LIMIT, Math.round(n)));
          p.onLabelMoveEnd?.(g.id, clamp(g.origin.x + g.delta.x), clamp(g.origin.y + g.delta.y));
        }
      }
    } else if (!cancel && g.onClick) p.onSelect(g.onClick);
    p.onPressChange(false);
  };

  const onSetMouseDown = (e: Konva.KonvaEventObject<MouseEvent>, id: string) => {
    if (e.evt.button !== 0 || performance.now() - lastTouch.current < GHOST_MOUSE_MS) return;
    const p = propsRef.current;
    const cur = p.selectedIds;
    const has = cur.includes(id);
    const additive = p.multiSelect || e.evt.shiftKey;
    const ids = has ? [...cur] : additive ? [...cur, id] : [id];
    if (!has) p.onSelect(ids);
    if (!p.editable || p.labelMoveMode) { if (has && cur.length > 1) p.onSelect([id]); return; }
    const item = p.data.items.find((i) => i.id === id);
    if (!item) return;
    beginGesture(e, { kind: 'items', id, ids, origin: { x: item.x, y: item.y }, onClick: !has ? null : additive ? without(cur, id) : cur.length > 1 ? [id] : null });
  };

  const onSetTouchStart = (e: Konva.KonvaEventObject<TouchEvent>, id: string) => {
    const p = propsRef.current;
    if (!p.editable || p.labelMoveMode || e.evt.touches.length !== 1 || twoFingerGesture.current) return;
    const has = p.selectedIds.includes(id);
    if (!has && coarse) return; // 고르지 않은 세트 위에서는 페이지 스크롤
    const item = p.data.items.find((i) => i.id === id);
    if (!item) return;
    // 탭했을 때의 선택은 onTap 에서 처리한다
    beginGesture(e, { kind: 'items', id, ids: has ? [...p.selectedIds] : p.multiSelect ? [...p.selectedIds, id] : [id], origin: { x: item.x, y: item.y }, onClick: null });
  };

  const onSetTap = (id: string) => {
    if (movedFar.current) return;
    const p = propsRef.current;
    const cur = p.selectedIds;
    p.onSelect(!p.multiSelect ? [id] : cur.includes(id) ? without(cur, id) : [...cur, id]);
  };

  const onLabelPress = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>, id: string, origin: Point) => {
    if ('touches' in e.evt ? e.evt.touches.length !== 1 || twoFingerGesture.current : e.evt.button !== 0 || performance.now() - lastTouch.current < GHOST_MOUSE_MS) return;
    beginGesture(e, { kind: 'label', id, ids: [id], origin: { ...origin }, onClick: null });
    propsRef.current.onSelect([id]);
  };

  const clientToLogical = (p: { clientX: number; clientY: number }): Point => {
    const rect = containerRef.current!.getBoundingClientRect();
    return screenToLogical(viewRef.current, { x: p.clientX - rect.left, y: p.clientY - rect.top });
  };

  const endMarquee = (p: { clientX: number; clientY: number } | null) => {
    const a = marqueeStart.current;
    if (!a) return;
    marqueeStart.current = null;
    setMarquee(null);
    if (!p || !movedFar.current) return;
    const b = clientToLogical(p);
    const cur = propsRef.current;
    const inside = cur.data.items.filter((i) => i.x >= Math.min(a.x, b.x) && i.x <= Math.max(a.x, b.x) && i.y >= Math.min(a.y, b.y) && i.y <= Math.max(a.y, b.y)).map((i) => i.id);
    if (inside.length) cur.onSelect([...new Set([...cur.selectedIds, ...inside])]);
  };

  // 캔버스 밖에서 움직이거나 놓아도 끝까지 따라간다
  const pointer = useRef({ moveGesture, finishGesture, endRotate, endMarquee, clientToLogical });
  pointer.current = { moveGesture, finishGesture, endRotate, endMarquee, clientToLogical };
  useEffect(() => {
    const release = () => { pointer.current.endRotate(); propsRef.current.onPressChange(false); };
    const mouseMove = (e: MouseEvent) => {
      const h = pointer.current;
      if (e.buttons === 0) {
        // 메뉴·창 전환 때문에 버튼을 뗀 신호를 놓친 경우: 커서를 따라다니지 않게 즉시 끝낸다
        if (gesture.current?.touchId === null) h.finishGesture();
        h.endMarquee(null);
        if (rotatingId.current) h.endRotate();
        const stage = stageRef.current;
        if (stage && Konva.DD._dragElements.has(stage._id)) {
          if (stage.isDragging()) stage.stopDrag();
          else { stage.draggable(false); stage.draggable(true); }
        }
        propsRef.current.onPressChange(false);
        return;
      }
      if (gesture.current?.touchId === null) h.moveGesture(e);
      else if (marqueeStart.current) {
        if (Math.hypot(e.clientX - downClient.current.x, e.clientY - downClient.current.y) > 6) movedFar.current = true;
        setMarquee({ a: marqueeStart.current, b: h.clientToLogical(e) });
      }
    };
    const mouseUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (gesture.current?.touchId === null) { pointer.current.moveGesture(e); pointer.current.finishGesture(); }
      pointer.current.endMarquee(e);
      release();
    };
    const touchOf = (e: TouchEvent) => {
      const id = gesture.current?.touchId;
      return id == null ? undefined : [...e.changedTouches].find((t) => t.identifier === id);
    };
    const touchMove = (e: TouchEvent) => { const t = touchOf(e); if (t && e.touches.length === 1) pointer.current.moveGesture(t); };
    const touchEnd = (e: TouchEvent) => {
      lastTouch.current = performance.now();
      if (touchOf(e)) pointer.current.finishGesture();
      release();
    };
    const touchCancel = (e: TouchEvent) => {
      lastTouch.current = performance.now();
      if (touchOf(e)) pointer.current.finishGesture(true);
      release();
    };
    // Ctrl+클릭(Mac) 메뉴가 뜨면 mouseup 이 오지 않는다
    const menu = () => { if (gesture.current?.touchId === null) pointer.current.finishGesture(true); };
    window.addEventListener('mousemove', mouseMove, true);
    window.addEventListener('mouseup', mouseUp);
    window.addEventListener('touchmove', touchMove);
    window.addEventListener('touchend', touchEnd);
    window.addEventListener('touchcancel', touchCancel);
    window.addEventListener('contextmenu', menu);
    return () => {
      window.removeEventListener('mousemove', mouseMove, true);
      window.removeEventListener('mouseup', mouseUp);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', touchEnd);
      window.removeEventListener('touchcancel', touchCancel);
      window.removeEventListener('contextmenu', menu);
    };
  }, []);

  const touchPair = (touches: TouchList) => {
    const rect = stageRef.current!.container().getBoundingClientRect();
    const p1 = { x: touches[0].clientX - rect.left, y: touches[0].clientY - rect.top };
    const p2 = { x: touches[1].clientX - rect.left, y: touches[1].clientY - rect.top };
    return { dist: Math.hypot(p1.x - p2.x, p1.y - p2.y), center: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 } };
  };

  // Non-passive native listeners run before Konva, including when a name label
  // stops event bubbling. A second finger must never move an item accidentally.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const start = (e: TouchEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      stage.draggable(false);
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        if (stage.isDragging()) stage.stopDrag();
        pointer.current.finishGesture(true);
        pointer.current.endRotate();
        twoFingerGesture.current = true;
        movedFar.current = true;
        pinch.current = touchPair(e.touches);
        return;
      }
      if (twoFingerGesture.current) { if (e.cancelable) e.preventDefault(); return; }
      const rect = stage.container().getBoundingClientRect();
      const point = { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
      const shape = stage.getIntersection(point);
      const set = shape?.findAncestor('.set');
      const label = shape?.findAncestor('.set-label');
      const p = propsRef.current;
      const editing = p.editable && !!set && (shape?.name() === 'rotate-handle' || (p.labelMoveMode ? !!label : p.selectedIds.includes(set.id()) || !coarse));
      // Konva normally prevents scrolling on every touched shape.
      shape?.preventDefault(!!editing);
      if (editing && e.cancelable) e.preventDefault();
    };
    const move = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        const next = touchPair(e.touches);
        const prev = pinch.current;
        if (prev && prev.dist > 0) {
          const v = viewRef.current;
          const anchor = screenToLogical(v, prev.center);
          const scale = clampScale(v.scale * next.dist / prev.dist);
          setView({ scale, x: next.center.x - anchor.x * scale, y: next.center.y - anchor.y * scale });
        }
        pinch.current = next;
        twoFingerGesture.current = true;
        movedFar.current = true;
      } else if (twoFingerGesture.current) {
        if (e.cancelable) e.preventDefault();
      }
    };
    const end = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch.current = null;
      if (e.touches.length === 0) {
        twoFingerGesture.current = false;
      }
    };
    el.addEventListener('touchstart', start, { capture: true, passive: false });
    el.addEventListener('touchmove', move, { capture: true, passive: false });
    el.addEventListener('touchend', end, true);
    el.addEventListener('touchcancel', end, true);
    return () => {
      el.removeEventListener('touchstart', start, true);
      el.removeEventListener('touchmove', move, true);
      el.removeEventListener('touchend', end, true);
      el.removeEventListener('touchcancel', end, true);
    };
  }, [coarse, setView]);

  const onTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length >= 2 || twoFingerGesture.current) return;
    if (rotatingId.current) { if (e.evt.cancelable) e.evt.preventDefault(); handleRotateMove(); }
    trackMove();
  };

  const trackMove = () => {
    const p = stageRef.current?.getPointerPosition();
    if (p && downPos.current && Math.hypot(p.x - downPos.current.x, p.y - downPos.current.y) > 6) movedFar.current = true;
  };

  const onPointerDownStage = () => {
    downPos.current = stageRef.current?.getPointerPosition() ?? null;
    movedFar.current = false;
  };

  const isEmptyTarget = (t: Konva.Node) => t === stageRef.current || t.name() === 'floor';

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    if (gesture.current) return; // 세트를 끄는 중에는 배율을 바꾸지 않는다
    const p = stageRef.current?.getPointerPosition();
    if (!p) return;
    const k = e.evt.ctrlKey ? 0.01 : 0.0015;
    const factor = Math.exp(-e.evt.deltaY * k);
    setView(zoomAt(viewRef.current, p, factor));
  };

  const labelFontSize = Math.min(20, Math.max(13, 9 / view.scale));

  return (
    <div
      ref={containerRef}
      className="stage-container"
      data-testid="stage"
      aria-label="무대 배치 편집 영역"
      role="application"
    >
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable={!coarse}
        preventDefault={false}
        onWheel={onWheel}
        onMouseDown={(e) => {
          onPointerDownStage();
          propsRef.current.onPressChange(true);
          if (e.evt.shiftKey && e.evt.button === 0 && editable && !props.labelMoveMode && isEmptyTarget(e.target)) {
            stageRef.current?.draggable(false); // 화면 이동 대신 네모 선택
            downClient.current = { x: e.evt.clientX, y: e.evt.clientY };
            marqueeStart.current = clientToLogical(e.evt);
          } else stageRef.current?.draggable(true);
        }}
        onTouchStart={(e) => {
          if (e.evt.touches.length === 1 && !twoFingerGesture.current) onPointerDownStage();
        }}
        onMouseMove={() => {
          handleRotateMove();
          trackMove();
        }}
        onTouchMove={onTouchMove}
        onTouchEnd={(e) => {
          if (e.evt.touches.length < 2) pinch.current = null;
        }}
        onMouseUp={endRotate}
        onDragEnd={(e) => {
          if (e.target === stageRef.current) {
            setView({ ...viewRef.current, x: e.target.x(), y: e.target.y() });
          }
        }}
        onClick={(e) => {
          if (isEmptyTarget(e.target) && !movedFar.current && !props.multiSelect && !('shiftKey' in e.evt && e.evt.shiftKey)) props.onSelect([]);
        }}
        onTap={(e) => {
          if (isEmptyTarget(e.target) && !movedFar.current && !props.multiSelect && !('shiftKey' in e.evt && e.evt.shiftKey)) props.onSelect([]);
        }}
      >
        <Layer>
          <StageBackground stage={data.stage} showGrid={showGrid} scale={view.scale} />
        </Layer>
        <Layer>
          {orderedItems.map((item) => {
            const selected = selectedSet.has(item.id);
            return (
              <SetNode
                key={item.id}
                item={item}
                label={labels.get(item.id)!}
                selected={selected}
                scale={view.scale}
                labelFontSize={labelFontSize}
                labelMoveMode={editable && props.labelMoveMode}
                onLabelPress={(e, origin) => onLabelPress(e, item.id, origin)}
                showRotateHandle={editable && !props.labelMoveMode && selectedIds.length === 1}
                onMouseDown={(e) => onSetMouseDown(e, item.id)}
                onTouchStart={(e) => onSetTouchStart(e, item.id)}
                onTap={() => onSetTap(item.id)}
                onRotateHandleDown={(e) => {
                  e.cancelBubble = true; // 세트 이동·화면 이동이 시작되지 않게
                  if (!editable || twoFingerGesture.current || ('touches' in e.evt && e.evt.touches.length !== 1)) return;
                  rotatingId.current = item.id;
                  props.onRotateStart(item.id);
                }}
              />
            );
          })}
          {marquee && (
            <Rect
              x={Math.min(marquee.a.x, marquee.b.x)}
              y={Math.min(marquee.a.y, marquee.b.y)}
              width={Math.abs(marquee.a.x - marquee.b.x)}
              height={Math.abs(marquee.a.y - marquee.b.y)}
              fill="rgba(37,99,235,0.1)"
              stroke="#2563eb"
              strokeWidth={1.5 / view.scale}
              listening={false}
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
}
