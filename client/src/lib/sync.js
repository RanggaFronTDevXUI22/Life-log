import api from '../api/client'
import { db, cacheTemplates, getMeta, setMeta } from './localDb'

const listeners = new Set()
let state = { phase: 'idle', pending: 0, conflicts: 0, errors: 0, lastSync: null, message: '' }
export const getSyncState = () => state
export function subscribe(fn) {
  listeners.add(fn)
  fn(state)
  return () => listeners.delete(fn)
}
function set(patch) {
  state = { ...state, ...patch }
  listeners.forEach((f) => f(state))
}

const opt = (timeout) => ({ timeout, noAuthRedirect: true })

async function refreshCounts() {
  const all = await (await db()).getAll('entries')
  set({
    pending: all.filter((e) => e.syncStatus === 'pending' && !e.deleted).length,
    conflicts: all.filter((e) => e.syncStatus === 'conflict').length,
    errors: all.filter((e) => e.syncStatus === 'error').length,
  })
}

const toPayload = (e) => (
  e.deleted
    ? { uuid: e.uuid, deleted: true }
    : {
        uuid: e.uuid,
        type: e.type,
        periodKey: e.periodKey,
        status: e.status,
        templateName: e.templateName,
        baseRevision: e.baseRevision ?? 0,
        answers: e.answers.map((a) => ({
          position: a.position, label: a.label, inputType: a.inputType,
          required: a.required, options: a.options || null, value: a.value,
        })),
      }
)

// Memperbarui satu entri lokal berdasarkan hasil dari server, tanpa menimpa ketikan baru
async function applyResult(sent, r) {
  const d = await db()
  const tx = d.transaction('entries', 'readwrite')
  const cur = await tx.store.get(r.uuid)
  if (cur) {
    const unchanged = cur.updatedAt === sent.updatedAt
    if (r.result === 'deleted') {
      if (unchanged && cur.deleted) await tx.store.delete(r.uuid)
    } else if (r.result === 'applied') {
      await tx.store.put(
        unchanged
          ? { ...cur, baseRevision: r.server.revision, syncStatus: 'synced', serverVersion: null, syncMessage: '' }
          : { ...cur, baseRevision: r.server.revision } // diedit saat dikirim: tetap pending
      )
    } else if (unchanged && r.result === 'conflict') {
      await tx.store.put({ ...cur, syncStatus: 'conflict', serverVersion: r.server, syncMessage: r.reason || '' })
    } else if (unchanged && r.result === 'error') {
      await tx.store.put({ ...cur, syncStatus: 'error', syncMessage: r.message || '' })
    }
  }
  await tx.done
}

async function pushAll() {
  const all = await (await db()).getAll('entries')
  const todo = all.filter((e) => e.syncStatus === 'pending' || e.syncStatus === 'error')
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50)
    const res = await api.post('/sync/push', { entries: batch.map(toPayload) }, opt(15000))
    for (const r of res.data.results) {
      const sent = batch.find((b) => b.uuid === r.uuid)
      if (sent) await applyResult(sent, r)
    }
  }
}

const fromServer = (s) => ({
  uuid: s.uuid, type: s.type, periodKey: s.periodKey, periodStart: s.periodStart, periodEnd: s.periodEnd,
  status: s.status, templateId: null, templateName: s.templateName, answers: s.answers,
  createdAt: s.updatedAt, updatedAt: s.updatedAt, baseRevision: s.revision,
  syncStatus: 'synced', serverVersion: null, syncMessage: '', deleted: false,
})

async function applyServerEntry(s) {
  const d = await db()
  const tx = d.transaction('entries', 'readwrite')
  const cur = await tx.store.get(s.uuid)
  if (cur) {
    if (cur.syncStatus === 'synced') {
      if (s.revision > (cur.baseRevision ?? 0) || s.updatedAt !== cur.updatedAt) {
        await tx.store.put(fromServer(s))
      }
    } else if (cur.syncStatus === 'conflict') {
      await tx.store.put({ ...cur, serverVersion: s })
    } // pending atau error: jangan ditimpa, push yang menilai konfliknya
  } else {
    const other = await tx.store.index('byPeriod').get([s.type, s.periodKey])
    if (other) {
      await tx.store.put({ ...other, syncStatus: 'conflict', serverVersion: s, syncMessage: 'Periode ini sudah punya entri lain di server' })
    } else {
      await tx.store.put(fromServer(s))
    }
  }
  await tx.done
}

async function reconcileDeleted(presentUuids) {
  if (!Array.isArray(presentUuids)) return
  const live = new Set(presentUuids)
  const d = await db()
  const all = await d.getAll('entries')
  const stale = all.filter((e) => e.syncStatus === 'synced' && !e.deleted && !live.has(e.uuid))
  if (!stale.length) return
  const tx = d.transaction('entries', 'readwrite')
  for (const e of stale) await tx.store.delete(e.uuid)
  await tx.done
}

async function pullAll() {
  let since = (await getMeta('lastPull')) || '1970-01-01T00:00:00.000Z'
  let serverTime
  let presentUuids = null
  let pulled = false
  for (;;) {
    const res = await api.get('/sync/pull', { params: { since }, ...opt(15000) })
    serverTime = res.data.serverTime
    if (Array.isArray(res.data.presentUuids)) presentUuids = res.data.presentUuids
    if (res.data.entries.length > 0) pulled = true
    for (const s of res.data.entries) await applyServerEntry(s)
    const last = res.data.entries[res.data.entries.length - 1]
    if (!res.data.hasMore || !last || last.updatedAt === since) break
    since = last.updatedAt
  }
  await reconcileDeleted(presentUuids)
  const overlapMs = Math.max(0, Date.parse(serverTime) - 2000)
  await setMeta('lastPull', new Date(overlapMs).toISOString())
  if (pulled) window.dispatchEvent(new Event('lifelog-remote-sync'))
}

let activeSync = null
let rerun = false
let failures = 0

async function runSyncOnce() {
  set({ phase: 'syncing', message: '' })
  try {
    const st = await api.get('/auth/status', opt(5000))
    if (!st.data.authenticated) {
      set({ phase: 'needs-login' })
      return
    }
    await pushAll()
    await pullAll()
    cacheTemplates((await api.get('/templates', opt(8000))).data)
    const lastSync = new Date().toISOString()
    await setMeta('lastSync', lastSync)
    failures = 0
    set({ phase: 'idle', lastSync })
  } catch (err) {
    failures += 1
    if (err.response) set({ phase: 'error', message: err.response.data?.error || 'Kesalahan server' })
    else set({ phase: 'offline', message: err.message })
  } finally {
    await refreshCounts()
  }
}

export async function syncNow() {
  if (activeSync) {
    rerun = true
    return activeSync
  }
  activeSync = (async () => {
    try {
      do {
        rerun = false
        await runSyncOnce()
      } while (rerun)
    } finally {
      activeSync = null
    }
  })()
  return activeSync
}

export async function syncPending() {
  const all = await (await db()).getAll('entries')
  if (all.some((e) => e.syncStatus === 'pending' || e.syncStatus === 'error')) {
    await syncNow()
  }
}

let started = false
export function startSync() {
  if (started) return
  started = true
  let debounce
  window.addEventListener('online', syncNow)
  window.addEventListener('lifelog-local-change', () => {
    refreshCounts()
    clearTimeout(debounce)
    debounce = setTimeout(syncNow, 2000)
  })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow() })
  let tick = 0
  setInterval(() => {
    if (document.hidden) return
    tick += 1
    if (tick >= 2 ** Math.min(failures, 4)) { // jeda makin panjang saat server tak terjangkau
      tick = 0
      syncNow()
    }
  }, 60000)
  syncNow()
}