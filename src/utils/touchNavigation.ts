export interface SwipeBackGestureInput {
  startClientX: number
  startX: number
  startY: number
  endX: number
  endY: number
  durationMs: number
  multiTouch?: boolean
  cancelled?: boolean
  blockedTarget?: boolean
}

export const SWIPE_BACK_EDGE_PX = 40
export const SWIPE_BACK_MIN_DX_PX = 84
export const SWIPE_BACK_MAX_DY_PX = 56
export const SWIPE_BACK_DIRECTION_RATIO = 2
export const SWIPE_BACK_MAX_DURATION_MS = 800

const BLOCKED_TARGET_SELECTOR = [
  'input',
  'textarea',
  'select',
  'option',
  '[contenteditable="true"]',
  '[role="slider"]',
  '[role="menu"]',
  '[role="dialog"]',
].join(', ')

export function isSwipeBackBlockedTarget(target: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false
  if (target.closest(BLOCKED_TARGET_SELECTOR)) return true

  let node: Element | null = target
  while (node) {
    if (node instanceof HTMLElement && node.scrollWidth > node.clientWidth + 4) {
      const style = window.getComputedStyle(node)
      if (style.overflowX === 'auto' || style.overflowX === 'scroll') {
        return true
      }
    }
    node = node.parentElement
  }
  return false
}

export function shouldTriggerSwipeBack(gesture: SwipeBackGestureInput): boolean {
  if (gesture.cancelled || gesture.multiTouch || gesture.blockedTarget) return false
  if (!Number.isFinite(gesture.startClientX) || gesture.startClientX > SWIPE_BACK_EDGE_PX) return false
  if (!Number.isFinite(gesture.durationMs) || gesture.durationMs < 0 || gesture.durationMs > SWIPE_BACK_MAX_DURATION_MS) {
    return false
  }

  const deltaX = gesture.endX - gesture.startX
  const absDeltaY = Math.abs(gesture.endY - gesture.startY)
  if (deltaX < SWIPE_BACK_MIN_DX_PX) return false
  if (absDeltaY > SWIPE_BACK_MAX_DY_PX) return false
  return deltaX >= absDeltaY * SWIPE_BACK_DIRECTION_RATIO
}
