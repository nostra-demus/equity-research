import { flushSync } from 'react-dom'

// Visibility and history events can arrive in either order. One controller per visible visit
// prevents duplicate reads; a hidden or cached page retains neither a pending read nor its result.
export function whilePrivateMemoVisible(read: (signal: AbortSignal) => void, clear: () => void) {
  let controller: AbortController | null = null
  let away = false
  function sync() {
    if (away || document.visibilityState !== 'visible') {
      if (controller) {
        controller.abort()
        controller = null
        flushSync(clear)
      }
    } else if (!controller) {
      controller = new AbortController()
      read(controller.signal)
    }
  }
  const hide = () => { away = true; sync() }
  const show = (e: PageTransitionEvent) => { if (e.persisted) { away = false; sync() } }
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pagehide', hide)
  window.addEventListener('pageshow', show)
  sync() // A link opened in a background tab waits until it is viewed.
  return () => {
    controller?.abort()
    document.removeEventListener('visibilitychange', sync)
    window.removeEventListener('pagehide', hide)
    window.removeEventListener('pageshow', show)
  }
}
