// Único lugar que lê e grava dados. Para ligar um banco depois, troque este arquivo.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { DB, User, Church } from '../types'
import { fakeData } from './fake'

const KEY = 'seeds-demo-v3'
export const uid = () => crypto.randomUUID()

type Table = keyof DB
type Row<T extends Table> = DB[T][number]

/** Completa dados salvos por versões anteriores do app. */
function upgrade(db: any): DB {
  return {
    ...db,
    churches: db.churches.map((c: any) => ({ ...c, hasSquads: c.hasSquads ?? db.squads.some((q: any) => q.churchId === c.id) })),
    members: db.members.map((m: any) => ({ ...m, history: m.history ?? [], squadId: m.squadId ?? db.squads.find((q: any) => q.leaderId === m.id)?.id ?? '' })),
  }
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return upgrade(JSON.parse(raw))
  } catch { /* dados corrompidos: recomeça */ }
  return fakeData()
}

function useStore() {
  const [db, setDb] = useState<DB>(load)
  const [userId, setUserId] = useState(() => sessionStorage.getItem('user') ?? '')
  const [churchId, setChurchId] = useState(() => sessionStorage.getItem('church') ?? '')
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { alert('Sem espaço no navegador: a última alteração não será guardada. Remova algumas fotos.') }
  }, [db])
  useEffect(() => sessionStorage.setItem('user', userId), [userId])
  useEffect(() => sessionStorage.setItem('church', churchId), [churchId])

  const user: User | undefined = db.users.find((u) => u.id === userId && u.status === 'Ativo')
  const admin = user?.role === 'admin'
  const myChurches: Church[] = admin ? db.churches : db.churches.filter((c) => user?.churchIds.includes(c.id))
  // '' = visão global (só administrador)
  const selected = myChurches.find((c) => c.id === churchId) ?? (admin ? undefined : myChurches[0])

  /** A igreja e as que têm ela como host. */
  const withHosted = (id: string) => [id, ...db.churches.filter((c) => c.eventHostId === id).map((c) => c.id)]
  const scope = new Set(selected ? withHosted(selected.id) : myChurches.flatMap((c) => withHosted(c.id)))

  return {
    db, user, admin, myChurches, selected, scope, withHosted,
    login: (id: string) => { setChurchId(''); setUserId(id) },
    logout: () => { setUserId(''); setChurchId('') },
    selectChurch: setChurchId,
    reset: () => setDb(fakeData()),
    save<T extends Table>(table: T, row: Row<T>) {
      setDb((d) => {
        const list = d[table] as Row<T>[]
        const exists = list.some((r) => r.id === row.id)
        return { ...d, [table]: exists ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row] }
      })
    },
    remove(table: Table, id: string) {
      setDb((d) => {
        const next = { ...d, [table]: d[table].filter((r) => r.id !== id) } as DB
        if (table === 'churches') {
          next.seeds = next.seeds.filter((s) => s.churchId !== id)
          next.members = next.members.filter((m) => m.churchId !== id)
          next.events = next.events.filter((e) => e.churchId !== id)
          next.squads = next.squads.filter((q) => q.churchId !== id)
          next.users = next.users.map((u) => ({ ...u, churchIds: u.churchIds.filter((c) => c !== id) }))
          next.churches = next.churches.map((c) => (c.eventHostId === id ? { ...c, eventHostId: '' } : c))
        }
        if (table === 'squads') {
          next.seeds = next.seeds.map((p) => (p.squadId === id ? { ...p, squadId: '' } : p))
          next.members = next.members.map((m) => (m.squadId === id ? { ...m, squadId: '' } : m))
        }
        const events = new Set(next.events.map((e) => e.id))
        const people = new Set([...next.seeds, ...next.members].map((p) => p.id))
        next.attendances = next.attendances.filter((a) => events.has(a.eventId) && people.has(a.personId))
        return next
      })
    },
  }
}

const Ctx = createContext<ReturnType<typeof useStore> | null>(null)
export const StoreProvider = ({ children }: { children: ReactNode }) => <Ctx.Provider value={useStore()}>{children}</Ctx.Provider>
export const useApp = () => useContext(Ctx)!
