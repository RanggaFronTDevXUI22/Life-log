import { openDB } from 'idb'
import { periodFromKey, todayStr } from './periods'

const fail = (msg) => { throw new Error(msg) }
const now = () => new Date().toISOString()

let dbp
export function db() {
  dbp ||= openDB('lifelog', 2, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        const e = d.createObjectStore('entries', { keyPath: 'uuid' })
        e.createIndex('byPeriod', ['type', 'periodKey'], { unique: true })
        e.createIndex('byStart', 'periodStart')
        d.createObjectStore('templates', { keyPath: 'id' })
      }
      if (oldVersion < 2) d.createObjectStore('meta', { keyPath: 'key' })
    },
  })
  return dbp
}

export async function getMeta(key) {
  return (await (await db()).get('meta', key))?.value
}
export async function setMeta(key, value) {
  await (await db()).put('meta', { key, value })
}
// Template hanya diunduh dari laptop, lalu disimpan untuk dipakai offline
export async function cacheTemplates(list) {
  const tx = (await db()).transaction('templates', 'readwrite')
  await tx.store.clear()
  for (const t of list) await tx.store.put(t)
  await tx.done
}

export async function activeTemplate(type) {
  const all = await (await db()).getAll('templates')
  return all.find((t) => t.type === type && t.isActive) || null
}

export async function getEntry(type, periodKey) {
  const e = await (await db()).getFromIndex('entries', 'byPeriod', [type, periodKey])
  return e && !e.deleted ? e : undefined
}

function checkValue(a, v) {
  if (v === '') return
  if (a.inputType === 'mood' && !/^[1-5]$/.test(v)) fail(`"${a.label}": mood harus 1 sampai 5`)
  if (a.inputType === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) fail(`"${a.label}": format tanggal harus YYYY-MM-DD`)
  if (a.inputType === 'select' && !(a.options || []).includes(v)) fail(`"${a.label}": pilihan tidak valid`)
}

function uuid() {
  // Pakai getRandomValues agar tetap jalan di HTTP non-localhost (Tailscale IP) dan tidak dipangkas minifier
  const c = globalThis.crypto
  if (c && typeof c.getRandomValues === 'function') {
    const b = c.getRandomValues(new Uint8Array(16))
    b[6] = (b[6] & 0x0f) | 0x40
    b[8] = (b[8] & 0x3f) | 0x80
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

// values: { [nomorPertanyaan]: 'teks' }
export async function saveEntry({ type, periodKey, status = 'draft', values = {} }) {
  const period = periodFromKey(type, periodKey)
  if (!period) fail('Kunci periode tidak valid')

  const d = await db()
  const old = await d.getFromIndex('entries', 'byPeriod', [type, periodKey])
  const live = old && !old.deleted ? old : null

  let answers
  let templateName
  let templateId
  if (live) {
    answers = live.answers.map((a) => ({ ...a }))
    templateName = live.templateName
    templateId = live.templateId
  } else {
    const tpl = await activeTemplate(type)
    if (!tpl) fail('Belum ada template aktif untuk jenis ini')
    answers = tpl.questions.map((q) => ({
      questionId: q.id, label: q.label, inputType: q.inputType, required: q.required,
      options: q.options || null, position: q.position, value: '',
    }))
    templateName = tpl.name
    templateId = tpl.id
  }

  for (const [k, v] of Object.entries(values)) {
    const a = answers.find((x) => x.position === Number(k))
    if (!a) fail(`Pertanyaan nomor ${k} tidak ada di entri ini`)
    if (typeof v !== 'string') fail(`Jawaban nomor ${k} harus berupa teks`)
    const val = v.trim()
    if (val.length > 20000) fail('Jawaban terlalu panjang')
    checkValue(a, val)
    a.value = val
  }

  if (status === 'final') {
    const missing = answers.filter((a) => a.required && a.value === '')
    if (missing.length) fail(`Pertanyaan wajib belum diisi: ${missing.map((a) => a.label).join(', ')}`)
  }

  const t = now()
  const saved = {
    uuid: old ? old.uuid : uuid(),
    createdAt: old ? old.createdAt : t,
    baseRevision: old ? old.baseRevision ?? 0 : 0,
    type, periodKey,
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    status: live && live.status === 'final' && status === 'draft' ? 'final' : status,
    templateId, templateName, answers,
    updatedAt: t,
    syncStatus: old?.syncStatus === 'conflict' ? 'conflict' : 'pending',
    serverVersion: old?.serverVersion ?? null,
    syncMessage: '',
    deleted: false,
  }
  await d.put('entries', saved)
  window.dispatchEvent(new Event('lifelog-local-change'))
  return saved
}

export async function listEntries({ type, status, from, to, search, limit = 100, offset = 0 } = {}) {
  const all = await (await db()).getAllFromIndex('entries', 'byStart')
  const q = search ? search.toLowerCase() : ''
  return all
    .reverse()
    .filter((e) =>
      !e.deleted &&
      e.answers.some((a) => a.value !== '') &&
      (!type || e.type === type) &&
      (!status || e.status === status) &&
      (!from || e.periodStart >= from) &&
      (!to || e.periodStart <= to) &&
      (!q || e.answers.some((a) => a.value.toLowerCase().includes(q)))
    )
    .slice(offset, offset + limit)
}

// Penghapusan hanya menandai, supaya nanti ikut tersinkron
export async function deleteEntry(uuid) {
  const d = await db()
  const e = await d.get('entries', uuid)
  if (!e) return false
  await d.put('entries', { ...e, deleted: true, updatedAt: now(), syncStatus: 'pending' })
  window.dispatchEvent(new Event('lifelog-local-change'))
  return true
}