import { useEffect, useRef, useState } from "react";
import { getLinkPreview } from "@shared/api/api";

const hasContent = (preview) => Boolean(preview?.title || preview?.description || preview?.image);

export function useLinkPreview(url) {
  const anchorRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setIsVisible(true);
      observer.disconnect();
    }, { rootMargin: "200px" });

    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return undefined;

    let isCurrent = true;
    getLinkPreview(url)
      .then((preview) => {
        if (isCurrent && hasContent(preview)) setResult({ url, preview });
      })
      .catch(() => {});

    return () => {
      isCurrent = false;
    };
  }, [isVisible, url]);

  return { anchorRef, preview: result?.url === url ? result.preview : null };
}
