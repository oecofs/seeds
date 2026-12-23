import type { Member, Seed, Stage } from './types'

export function age(date: string) {
  if (!date) return null
  const [y, m, d] = date.split('-').map(Number)
  const now = new Date()
  const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)
  return now.getFullYear() - y - (before ? 1 : 0)
}

export const br = (date: string) => date.split('-').reverse().join('/')

export function today() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** dd/mm/aaaa (ou aaaa-mm-dd) para aaaa-mm-dd; '' se inválida. */
export function parseDate(text: string) {
  const m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  const iso = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : text
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const d = new Date(iso + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : ''
}

export function parseCsv(text: string): Record<string, string>[] {
  const clean = (v: string) => v.trim().replace(/^"|"$/g, '')
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []
  const head = lines[0].split(';').map(clean)
  return lines.slice(1).map((line) => {
    const cells = line.split(';').map(clean)
    return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? '']))
  })
}

export function downloadCsv(file: string, rows: string[][]) {
  // apóstrofo evita que o Excel trate o texto como fórmula
  const cell = (v: string) => (/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/[;\r\n]+/g, ' ')
  const blob = new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file
  a.click()
  URL.revokeObjectURL(a.href)
}

/** Trajetória gravada mais a passagem automática para Winner aos 14 anos. */
function sorted(p: Seed) {
  const list = [...p.history].sort((a, b) => a.date.localeCompare(b.date))
  if (!p.birthDate) return list
  const fourteen = `${Number(p.birthDate.slice(0, 4)) + 14}${p.birthDate.slice(4)}`
  return list.flatMap((h, i) => {
    if (h.stage !== 'Seed') return [h]
    const date = h.date > fourteen ? h.date : fourteen
    const next = list[i + 1]
    if (date > today() || (next && next.date <= date)) return [h]
    return [h, { date, stage: 'Winner' as const, churchId: h.churchId, note: 'Fez 14 anos' }]
  })
}
export const momentAt = (p: Seed, date: string) => sorted(p).filter((h) => h.date <= date).pop()
export const current = (p: Seed): Stage => sorted(p).pop()?.stage ?? 'Seed'
export const timeline = sorted

/** Reduz a foto para caber no navegador. */
export async function shrinkPhoto(file: File) {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 320 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.75)
}

export const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—')

export const memberStage = (m: Member): Stage => m.history.at(-1)?.stage ?? 'Equipe'

/** Igreja em que o membro estava ativo na data; undefined se já tinha saído. */
export function memberChurchAt(m: Member, date: string) {
  const step = m.history.filter((h) => h.date <= date).at(-1)
  if (step) return step.stage === 'Equipe' ? step.churchId : undefined
  return m.history[0]?.fromChurchId ?? m.history[0]?.churchId ?? m.churchId
}
