// Dedicated browser Web Worker for uninterrupted clock sync, countdown ticks, and registration retry heartbeats

let countdownActive = false;
let lastCountdownTick = 0;
let lastClockSync = 0;
let lastRetryTick = 0;

setInterval(() => {
  const now = Date.now();

  if (countdownActive && now - lastCountdownTick >= 100) {
    lastCountdownTick = now;
    self.postMessage({ type: 'tick:countdown', now });
  }

  if (now - lastRetryTick >= 2500) {
    lastRetryTick = now;
    self.postMessage({ type: 'tick:retryQueue', now });
  }

  if (now - lastClockSync >= 8000) {
    lastClockSync = now;
    self.postMessage({ type: 'tick:clockSync', now });
  }
}, 100);

self.onmessage = (event: MessageEvent) => {
  const data = event.data;
  if (data?.type === 'setCountdownActive') {
    countdownActive = Boolean(data.active);
    if (countdownActive) {
      lastCountdownTick = 0;
    }
  }
};
