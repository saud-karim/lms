/**
 * Simulated video processing: no queue — status/progress are derived from elapsed time on read.
 * READY once `processingMs` (default 20s) has elapsed since the recording was created.
 */
export function recordingState(createdAt: Date, processingMs: number, now: Date): { status: 'PROCESSING' | 'READY'; progress: number } {
  const elapsed = Math.max(0, now.getTime() - createdAt.getTime());
  if (processingMs <= 0 || elapsed >= processingMs) return { status: 'READY', progress: 100 };
  return { status: 'PROCESSING', progress: Math.min(99, Math.floor((elapsed / processingMs) * 100)) };
}

export const DEFAULT_PROCESSING_MS = 20_000;
