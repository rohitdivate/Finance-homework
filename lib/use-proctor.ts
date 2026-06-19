"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface ProctorState {
  blurCount: number;
  pasteBlocked: number;
  copyBlocked: number;
  fullscreenExits: number;
  isFullscreen: boolean;
}

/**
 * Lightweight, humane proctoring. Counts integrity signals for later human
 * review (never used to auto-reject). Blocks copy/paste with a friendly notice
 * and tracks fullscreen state so the runner can show a calm re-entry overlay.
 */
export function useProctor(active: boolean) {
  const counts = useRef({ blurCount: 0, pasteBlocked: 0, copyBlocked: 0, fullscreenExits: 0 });
  const [state, setState] = useState<ProctorState>({
    blurCount: 0,
    pasteBlocked: 0,
    copyBlocked: 0,
    fullscreenExits: 0,
    isFullscreen: false,
  });
  const [pasteNotice, setPasteNotice] = useState(false);

  const sync = useCallback(() => {
    setState((s) => ({ ...counts.current, isFullscreen: s.isFullscreen }));
  }, []);

  useEffect(() => {
    if (!active) return;

    const onBlur = () => {
      if (document.visibilityState === "hidden" || !document.hasFocus()) {
        counts.current.blurCount++;
        sync();
      }
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        counts.current.blurCount++;
        sync();
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      counts.current.pasteBlocked++;
      setPasteNotice(true);
      sync();
      window.setTimeout(() => setPasteNotice(false), 2600);
    };
    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      counts.current.copyBlocked++;
      sync();
    };
    const onContext = (e: MouseEvent) => e.preventDefault();
    const onFsChange = () => {
      const fs = !!document.fullscreenElement;
      setState((s) => {
        if (s.isFullscreen && !fs) counts.current.fullscreenExits++;
        return { ...counts.current, isFullscreen: fs };
      });
    };

    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("paste", onPaste, true);
    document.addEventListener("copy", onCopy, true);
    document.addEventListener("contextmenu", onContext);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("copy", onCopy, true);
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, [active, sync]);

  const enterFullscreen = useCallback(async () => {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // fullscreen optional; ignore failures (some browsers/policies block it)
    }
  }, []);

  return { state, pasteNotice, enterFullscreen };
}
