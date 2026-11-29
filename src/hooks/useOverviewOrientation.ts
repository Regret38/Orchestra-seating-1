import { useEffect, useState } from 'react';

export interface OverviewOrientation {
  /** 팝업을 90도 돌려서 표시하는지 */
  rotated: boolean;
  /** 사용자가 보는 팝업 모양이 가로인지 (화면 방향과 회전 여부를 함께 반영) */
  showsLandscape: boolean;
  /** 터치 기기에서 가로/세로 전환 버튼을 보여 줄지 */
  canToggle: boolean;
  /** 가로 보기 ⇄ 세로 보기 */
  toggle(): void;
}

const isCoarse = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const isLandscapeScreen = () => typeof window !== 'undefined' && window.matchMedia('(orientation: landscape)').matches;

/**
 * 휴대폰·태블릿을 세로로 들고 열면 팝업을 가로로 돌려서 시작한다.
 * 기기를 실제로 돌리면 기기 방향을 따라가고, 전환 버튼으로 언제든 가로/세로를 바꿀 수 있다.
 */
export function useOverviewOrientation(): OverviewOrientation {
  const [canToggle] = useState(isCoarse);
  const [screenLandscape, setScreenLandscape] = useState(isLandscapeScreen);
  const [rotated, setRotated] = useState(() => isCoarse() && !isLandscapeScreen());
  useEffect(() => {
    const orientation = window.matchMedia('(orientation: landscape)');
    let last = orientation.matches;
    const followDevice = () => {
      // 주소 표시줄로 높이만 조금 바뀌는 경우는 무시하고, 실제 방향이 바뀌었을 때만 기기 방향을 따른다.
      if (orientation.matches === last) return;
      last = orientation.matches;
      setScreenLandscape(orientation.matches);
      setRotated(false);
    };
    orientation.addEventListener('change', followDevice);
    window.addEventListener('resize', followDevice);
    return () => {
      orientation.removeEventListener('change', followDevice);
      window.removeEventListener('resize', followDevice);
    };
  }, []);
  return {
    rotated,
    showsLandscape: screenLandscape !== rotated,
    canToggle: canToggle || rotated,
    toggle: () => setRotated(r => !r),
  };
}
