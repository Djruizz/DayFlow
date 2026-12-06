export function useSoundAlert() {
  function getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const Ctor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      return new Ctor()
    } catch {
      return null
    }
  }

  function playFocusCompleteSound() {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([120, 70, 180])
      } catch {
        // Ignore vibration failures
      }
    }

    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99] // C5, E5, G5

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.14)

      gain.gain.setValueAtTime(0.001, now + idx * 0.14)
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.55)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now + idx * 0.14)
      osc.stop(now + idx * 0.14 + 0.6)
    })

    setTimeout(() => {
      void ctx.close()
    }, 1400)
  }

  function playBonusPing() {
    const ctx = getAudioContext()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(587.33, now)
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.1, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.28)
    setTimeout(() => {
      void ctx.close()
    }, 450)
  }

  return {
    playFocusCompleteSound,
    playBonusPing,
  }
}
