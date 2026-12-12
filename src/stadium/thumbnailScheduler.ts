const busySources = new Set<string>();
const resumeWaiters: Array<() => void> = [];

export function setThumbnailWorkBusy(source: string, busy: boolean): void {
  if (busy) {
    busySources.add(source);
    return;
  }
  if (!busySources.delete(source)) return;
  if (busySources.size === 0) {
    while (resumeWaiters.length > 0) {
      const fn = resumeWaiters.shift();
      fn?.();
    }
  }
}

export function isThumbnailWorkBusy(): boolean {
  return busySources.size > 0;
}

export async function waitUntilThumbnailWorkResumed(minYieldMs = 16): Promise<void> {
  if (typeof window === 'undefined') return;
  if (minYieldMs > 0) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, minYieldMs));
  }
  while (busySources.size > 0) {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 180);
      resumeWaiters.push(() => {
        window.clearTimeout(timer);
        resolve();
      });
    });
  }
}
