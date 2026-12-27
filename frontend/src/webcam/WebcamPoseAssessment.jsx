import { useEffect, useRef } from "react";

import { useMediaPipePose } from "./useMediaPipePose.js";

/** Full-bleed camera view with the MediaPipe skeleton drawn on top. */
export function WebcamPoseAssessment({ stream, mirrored, onMetrics, onState }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const transform = mirrored ? "scaleX(-1)" : undefined;

  useMediaPipePose({ videoRef, canvasRef, active: Boolean(stream), onMetrics, onState });

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="relative h-full overflow-hidden bg-webcam">
      <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" style={{ transform }} />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" style={{ transform }} />
    </div>
  );
}
