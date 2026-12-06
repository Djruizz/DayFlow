import { onUnmounted, ref } from 'vue'

interface WakeLockSentinelLike {
  released: boolean
  release: () => Promise<void>
  addEventListener?: (type: string, listener: () => void) => void
}

export function useWakeLock() {
  const isSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const isActive = ref(false)
  let sentinel: WakeLockSentinelLike | null = null
  let shouldKeepAwake = false

  async function requestLock() {
    if (!isSupported) return
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> }
      }
      if (!nav.wakeLock) return
      sentinel = await nav.wakeLock.request('screen')
      isActive.value = true
      sentinel.addEventListener?.('release', () => {
        isActive.value = false
      })
    } catch {
      isActive.value = false
    }
  }

  function handleVisibilityChange() {
    if (document.visibilityState === 'visible' && shouldKeepAwake) {
      void requestLock()
    }
  }

  async function acquire() {
    shouldKeepAwake = true
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }
    await requestLock()
  }

  async function release() {
    shouldKeepAwake = false
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release()
      } catch {
        // Ignore release errors
      }
    }
    sentinel = null
    isActive.value = false
  }

  onUnmounted(() => {
    void release()
  })

  return {
    isSupported,
    isActive,
    acquire,
    release,
  }
}
