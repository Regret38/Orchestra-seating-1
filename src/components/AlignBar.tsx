import type { AlignMode } from '../domain/align';

const ACTIONS: { mode: AlignMode; label: string; min: number; hint: string; icon: string }[] = [
  { mode: 'row', label: '가로 한 줄', min: 2, hint: '좌우 위치는 두고 높이를 맞춥니다', icon: 'M3 12h18M5 9h3v6H5zM10.5 9h3v6h-3zM16 9h3v6h-3z' },
  { mode: 'column', label: '세로 한 줄', min: 2, hint: '위아래 위치는 두고 좌우를 맞춥니다', icon: 'M12 3v18M9 5h6v3H9zM9 10.5h6v3H9zM9 16h6v3H9z' },
  { mode: 'line', label: '비스듬히 한 줄', min: 3, hint: '가장 먼 두 세트를 잇는 직선 위로 나머지를 옮깁니다', icon: 'M4 20 20 4M4 17h3v3H4zM10.5 10.5h3v3h-3zM17 4h3v3h-3z' },
  { mode: 'distribute', label: '간격 똑같이', min: 3, hint: '양 끝은 두고 사이 간격을 같게 합니다', icon: 'M4 5v14M12 5v14M20 5v14M6 12h4M14 12h4' },
];

/** 여러 개를 골랐을 때 무대 아래에 나오는 정렬 막대 */
export function AlignBar({ count, overlap, onAlign, onUndo, onClear }: { count: number; overlap: boolean; onAlign(mode: AlignMode): void; onUndo(): void; onClear(): void }) {
  return <section className="align-bar" aria-label="정렬 도구">
    <strong role="status">{count ? `${count}개 선택` : '맞출 세트를 눌러 고르세요'}</strong>
    <div className="align-actions">{ACTIONS.map(a => <button key={a.mode} title={a.hint} disabled={count < a.min} onClick={() => onAlign(a.mode)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden><path d={a.icon}/></svg>{a.label}</button>)}</div>
    <button className="align-clear" disabled={!count} onClick={onClear}>선택 해제</button>
    {overlap && <p role="alert">세트가 겹쳤어요. <button onClick={onUndo}>정렬 되돌리기</button></p>}
  </section>;
}
