import { useCallback, useEffect, useState } from "react";

export function useRailOverflow(railRef, contentKey = "") {
  const [hasOverflow, setHasOverflow] = useState(false);

  const checkOverflow = useCallback(() => {
    const rail = railRef.current;
    setHasOverflow(Boolean(rail && rail.scrollWidth > rail.clientWidth + 4));
  }, [railRef]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) {
      setHasOverflow(false);
      return undefined;
    }

    const frame = window.requestAnimationFrame(checkOverflow);
    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(checkOverflow);

    resizeObserver?.observe(rail);
    window.addEventListener("resize", checkOverflow);

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", checkOverflow);
    };
  }, [checkOverflow, contentKey, railRef]);

  return hasOverflow;
}
