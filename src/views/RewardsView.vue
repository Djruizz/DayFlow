<script setup lang="ts">
import { ref } from 'vue'
import { Edit3, Gift, History, Plus, Trash2, X, Zap } from 'lucide-vue-next'
import type { Reward } from '../types/models'
import { formatDateTimeShort } from '../utils/dates'
import { useAppStore } from '../stores/useAppStore'

const store = useAppStore()

const showFormModal = ref(false)
const editingRewardId = ref<string | null>(null)
const formTitle = ref('')
const formDesc = ref('')
const formCost = ref(100)

const confirmingReward = ref<Reward | null>(null)

function openCreate() {
  editingRewardId.value = null
  formTitle.value = ''
  formDesc.value = ''
  formCost.value = 100
  showFormModal.value = true
}

function openEdit(reward: Reward) {
  editingRewardId.value = reward.id
  formTitle.value = reward.title
  formDesc.value = reward.description
  formCost.value = reward.costXp
  showFormModal.value = true
}

function saveReward() {
  if (!formTitle.value.trim()) return
  const payload = {
    title: formTitle.value.trim(),
    description: formDesc.value.trim() || 'Recompensa personal',
    costXp: Math.max(5, Number(formCost.value) || 50),
  }
  if (editingRewardId.value) {
    store.updateReward(editingRewardId.value, payload)
  } else {
    store.addReward(payload)
  }
  showFormModal.value = false
}

function confirmRedeem() {
  if (!confirmingReward.value) return
  store.redeemReward(confirmingReward.value.id)
  confirmingReward.value = null
}
</script>

<template>
  <div class="space-y-5 pb-28">
    <!-- XP Wallet Header -->
    <header class="rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-950/50 via-zinc-900 to-zinc-900 p-5 shadow-lg">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-xs font-medium uppercase tracking-wider text-emerald-300/80">
            Tienda de Recompensas
          </p>
          <div class="mt-1 flex items-baseline gap-1.5">
            <span class="text-4xl font-extrabold text-emerald-400 tabular-nums">
              {{ store.xpSummary.availableXp }}
            </span>
            <span class="text-sm font-semibold text-emerald-300/80">XP disponibles</span>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Nueva
        </button>
      </div>
      <p class="mt-2 text-xs text-zinc-400">
        Acumulados en el periodo: {{ store.xpSummary.totalEarned }} XP · Canjeados: {{ store.xpSummary.totalSpent }} XP
      </p>
    </header>

    <!-- Rewards List -->
    <section class="space-y-2.5">
      <h2 class="px-1 text-sm font-semibold text-zinc-200">Premios disponibles</h2>

      <div
        v-if="store.state.rewards.length === 0"
        class="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-6 text-center text-xs text-zinc-400"
      >
        Aún no tienes recompensas. Crea premios que te motiven a mantener tu constancia diaria.
      </div>

      <div
        v-for="reward in store.state.rewards"
        :key="reward.id"
        class="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-4"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <Gift class="h-4 w-4 shrink-0 text-emerald-400" />
              <h3 class="truncate text-sm font-semibold text-zinc-100">{{ reward.title }}</h3>
            </div>
            <p class="mt-1 text-xs text-zinc-400">{{ reward.description }}</p>
          </div>

          <div class="flex shrink-0 items-center gap-1">
            <button
              type="button"
              class="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
              title="Editar"
              @click="openEdit(reward)"
            >
              <Edit3 class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
              title="Eliminar"
              @click="store.deleteReward(reward.id)"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-3">
          <span class="inline-flex items-center gap-1 text-sm font-bold text-emerald-300 tabular-nums">
            <Zap class="h-4 w-4" />
            {{ reward.costXp }} XP
          </span>

          <button
            type="button"
            :disabled="store.xpSummary.availableXp < reward.costXp"
            class="rounded-xl px-4 py-2 text-xs font-semibold transition-colors"
            :class="
              store.xpSummary.availableXp >= reward.costXp
                ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 active:scale-95'
                : 'cursor-not-allowed border border-zinc-800 bg-zinc-950 text-zinc-500'
            "
            @click="confirmingReward = reward"
          >
            {{
              store.xpSummary.availableXp >= reward.costXp
                ? 'Canjear'
                : `Faltan ${reward.costXp - store.xpSummary.availableXp} XP`
            }}
          </button>
        </div>
      </div>
    </section>

    <!-- Redemption History -->
    <section class="space-y-2.5">
      <div class="flex items-center gap-1.5 px-1">
        <History class="h-4 w-4 text-zinc-400" />
        <h2 class="text-sm font-semibold text-zinc-200">Historial reciente</h2>
      </div>

      <div
        v-if="store.state.redemptions.length === 0"
        class="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-4 text-center text-xs text-zinc-500"
      >
        Todavía no has canjeado ninguna recompensa.
      </div>

      <div v-else class="space-y-2">
        <div
          v-for="item in store.state.redemptions.slice(0, 15)"
          :key="item.id"
          class="flex items-center justify-between rounded-2xl border border-zinc-800/70 bg-zinc-900/50 px-3.5 py-2.5"
        >
          <div class="min-w-0">
            <p class="truncate text-xs font-medium text-zinc-200">{{ item.rewardTitle }}</p>
            <p class="text-[11px] text-zinc-500">{{ formatDateTimeShort(item.redeemedAt) }}</p>
          </div>
          <span class="shrink-0 text-xs font-semibold text-rose-300 tabular-nums">
            -{{ item.costXp }} XP
          </span>
        </div>
      </div>
    </section>

    <!-- Confirm Redeem Modal -->
    <div
      v-if="confirmingReward"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      @click.self="confirmingReward = null"
    >
      <div class="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
        <h3 class="text-base font-bold text-zinc-100">Confirmar canje</h3>
        <p class="mt-1.5 text-sm text-zinc-300">
          ¿Canjear <strong>{{ confirmingReward.title }}</strong> por
          <strong class="text-emerald-400">{{ confirmingReward.costXp }} XP</strong>?
        </p>
        <p class="mt-1 text-xs text-zinc-500">
          Te quedarán {{ store.xpSummary.availableXp - confirmingReward.costXp }} XP disponibles.
        </p>
        <div class="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            class="rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
            @click="confirmingReward = null"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            @click="confirmRedeem"
          >
            Sí, canjear
          </button>
        </div>
      </div>
    </div>

    <!-- Create / Edit Reward Modal -->
    <div
      v-if="showFormModal"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      @click.self="showFormModal = false"
    >
      <div class="w-full max-w-md rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-3xl">
        <div class="mb-4 flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100">
            {{ editingRewardId ? 'Editar recompensa' : 'Nueva recompensa' }}
          </h3>
          <button
            type="button"
            class="rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            @click="showFormModal = false"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="saveReward">
          <div>
            <label class="mb-1.5 block text-xs font-medium text-zinc-400">Título</label>
            <input
              v-model="formTitle"
              type="text"
              required
              placeholder="Ej. Pedir sushi o hamburguesa"
              class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-medium text-zinc-400">Descripción breve</label>
            <input
              v-model="formDesc"
              type="text"
              placeholder="Ej. Para celebrar una buena semana"
              class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-medium text-zinc-400">Costo en XP</label>
            <input
              v-model.number="formCost"
              type="number"
              min="5"
              step="5"
              required
              class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            class="w-full rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            {{ editingRewardId ? 'Guardar cambios' : 'Crear recompensa' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
