<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useAppStore } from './stores/useAppStore'
import { getTodayKey } from './utils/dates'
import OnboardingView from './views/OnboardingView.vue'
import TodayView from './views/TodayView.vue'
import FocusView from './views/FocusView.vue'
import RewardsView from './views/RewardsView.vue'
import ProgressView from './views/ProgressView.vue'
import SettingsView from './views/SettingsView.vue'
import BottomNav from './components/BottomNav.vue'

const store = useAppStore()

function checkDateRollover() {
  const current = getTodayKey()
  if (current !== store.todayKey) {
    store.ensureTodayReady(current)
  }
}

function handleVisibility() {
  if (document.visibilityState === 'visible') {
    checkDateRollover()
  }
}

let minuteCheck: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibility)
  minuteCheck = setInterval(checkDateRollover, 60_000)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', handleVisibility)
  if (minuteCheck) clearInterval(minuteCheck)
})

function handleFocusComplete(payload: {
  taskId: string
  minutes: number
  sessionsEarned: number
}) {
  store.recordFocusSession(payload.taskId, payload.minutes, payload.sessionsEarned)
}
</script>

<template>
  <div class="min-h-dvh bg-zinc-950 text-zinc-100">
    <!-- Toast Notification -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="-translate-y-3 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="-translate-y-3 opacity-0"
    >
      <div
        v-if="store.toast"
        class="safe-top-offset fixed inset-x-0 z-50 mx-auto max-w-md px-4 pointer-events-none"
      >
        <div
          class="rounded-2xl border px-4 py-2.5 text-center text-xs font-semibold shadow-xl backdrop-blur-md"
          :class="{
            'border-emerald-500/40 bg-emerald-950/90 text-emerald-200': store.toast.tone === 'emerald',
            'border-amber-500/40 bg-amber-950/90 text-amber-200': store.toast.tone === 'amber',
            'border-sky-500/40 bg-sky-950/90 text-sky-200': store.toast.tone === 'sky',
            'border-rose-500/40 bg-rose-950/90 text-rose-200': store.toast.tone === 'rose',
          }"
        >
          {{ store.toast.text }}
        </div>
      </div>
    </Transition>

    <!-- Onboarding vs Main App -->
    <OnboardingView v-if="!store.state.season.onboardingCompleted" />

    <template v-else>
      <main class="safe-top mx-auto min-h-dvh max-w-md px-4">
        <TodayView v-if="store.activeTab === 'today'" />
        <RewardsView v-else-if="store.activeTab === 'rewards'" />
        <ProgressView v-else-if="store.activeTab === 'progress'" />
        <SettingsView v-else-if="store.activeTab === 'settings'" />
      </main>

      <BottomNav
        :active-tab="store.activeTab"
        @select="store.activeTab = $event"
      />

      <FocusView
        v-if="store.activeFocusTask"
        :task="store.activeFocusTask"
        @close="store.closeFocus"
        @complete="handleFocusComplete"
      />
    </template>
  </div>
</template>
