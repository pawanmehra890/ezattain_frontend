type FacilitySwitchListener = () => void;

let isActive = false;
let pendingCount = 0;
const listeners = new Set<FacilitySwitchListener>();

let debounceClearTimer: ReturnType<typeof setTimeout> | null = null;
let idleClearTimer: ReturnType<typeof setTimeout> | null = null;
let maxClearTimer: ReturnType<typeof setTimeout> | null = null;

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function clearTimers() {
  if (debounceClearTimer) {
    clearTimeout(debounceClearTimer);
    debounceClearTimer = null;
  }
  if (idleClearTimer) {
    clearTimeout(idleClearTimer);
    idleClearTimer = null;
  }
  if (maxClearTimer) {
    clearTimeout(maxClearTimer);
    maxClearTimer = null;
  }
}

export function getFacilitySwitchState() {
  return { isActive, pendingCount };
}

export function subscribeFacilitySwitch(listener: FacilitySwitchListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function beginFacilitySwitch() {
  clearTimers();
  isActive = true;
  pendingCount = 0;
  notifyListeners();

  idleClearTimer = setTimeout(() => {
    if (isActive && pendingCount === 0) {
      endFacilitySwitch();
    }
  }, 700);

  maxClearTimer = setTimeout(() => {
    if (isActive) {
      endFacilitySwitch();
    }
  }, 12000);
}

export function endFacilitySwitch() {
  if (!isActive) return;
  clearTimers();
  isActive = false;
  pendingCount = 0;
  notifyListeners();
}

/** Track an in-flight API request triggered after a facility switch. */
export function trackFacilitySwitchRequest(): (() => void) | undefined {
  if (!isActive) return undefined;

  pendingCount += 1;
  if (idleClearTimer) {
    clearTimeout(idleClearTimer);
    idleClearTimer = null;
  }
  notifyListeners();

  let released = false;
  return () => {
    if (released || !isActive) return;
    released = true;
    pendingCount = Math.max(0, pendingCount - 1);
    notifyListeners();

    if (pendingCount === 0) {
      if (debounceClearTimer) clearTimeout(debounceClearTimer);
      debounceClearTimer = setTimeout(() => {
        if (isActive && pendingCount === 0) {
          endFacilitySwitch();
        }
      }, 200);
    }
  };
}
