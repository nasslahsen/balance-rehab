import { useCallback, useEffect, useRef, useState } from "react";

import { requestCameraStream } from "../../webcam/poseReplay.js";

const ERROR_REASONS = { NotAllowedError: "permissionDenied", SecurityError: "permissionDenied", NotFoundError: "noCamera", OverconstrainedError: "noCamera" };

function stopStream(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

/**
 * Requests the webcam while `enabled`. `status` is "requesting", "ready" or "unavailable";
 * `reason` ("permissionDenied", "noCamera", "failed") says why it is unavailable.
 */
export function useCamera(enabled) {
  const [state, setState] = useState({ stream: null, status: "requesting", reason: null });
  const streamRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    requestCameraStream()
      .then((stream) => {
        if (cancelled) {
          stopStream(stream);
          return;
        }
        streamRef.current = stream;
        setState({ stream, status: "ready", reason: null });
      })
      .catch((error) => {
        if (!cancelled) setState({ stream: null, status: "unavailable", reason: ERROR_REASONS[error?.name] ?? "failed" });
      });
    return () => {
      cancelled = true;
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, [enabled]);

  const release = useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;
  }, []);

  return { ...state, release };
}
