"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface ProctorState {
  blurCount: number;
  pasteBlocked: number; // retained name for the review payload; now "paste events seen"
  copyBlocked: number; // "copy events seen"
  fullscreenExits: number;
  isFullscreen: boolean;
}

/**
 * Lightweight, humane proctoring. Counts integrity signals for later HUMAN
 * review only (never auto-reject) and, deliberately, does NOT block copy/paste
 * or the context menu: client-side blocking is trivially bypassed (screenshot,
 * second device), is documented security theater against LLM assistance, and
 * harms assistive-technology users. We record the signals honestly instead.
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
    // Record, do not block.
    const onPaste = () => {
      counts.current.pasteBlocked++;
      sync();
    };
    const onCopy = () => {
      counts.current.copyBlocked++;
      sync();
    };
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
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("copy", onCopy, true);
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

  return { state, enterFullscreen };
}
