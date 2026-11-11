import { useEffect, useState } from 'react';

/** Start mobile portrait screens with a landscape sheet, then follow device turns. */
export function useOverviewOrientation(): [boolean, () => void] {
  const [initialLandscape, setInitialLandscape] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches && window.innerHeight > window.innerWidth,
  );
  useEffect(() => {
    const orientation = window.matchMedia('(orientation: landscape)');
    const startedLandscape = orientation.matches;
    const followDevice = () => {
      if (orientation.matches !== startedLandscape) setInitialLandscape(false);
    };
    orientation.addEventListener('change', followDevice);
    window.addEventListener('resize', followDevice);
    return () => {
      orientation.removeEventListener('change', followDevice);
      window.removeEventListener('resize', followDevice);
    };
  }, []);
  return [initialLandscape, () => setInitialLandscape(false)];
}
