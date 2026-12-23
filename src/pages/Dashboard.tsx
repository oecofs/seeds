import { useApp } from '../data/store'
import { Bars, Stat } from '../ui'
import { br, current, memberStage, momentAt, today } from '../lib'

export function Dashboard() {
  const { db, scope, selected, withHosted } = useApp()
  const seeds = db.seeds.filter((s) => scope.has(s.churchId) && current(s) === 'Seed')
  const members = db.members.filter((m) => scope.has(m.churchId) && memberStage(m) === 'Equipe')
  const events = db.events.filter((e) => !e.churchId || scope.has(e.churchId))
  const people = new Set([...db.seeds, ...db.members].filter((p) => scope.has(p.churchId)).map((p) => p.id))
  const present = db.attendances.filter((a) => a.present && people.has(a.personId))

  const frequency = events.filter((e) => e.date <= today()).sort((a, b) => a.date.localeCompare(b.date)).slice(-10)
    .map((e) => ({ label: br(e.date).slice(0, 5), value: present.filter((a) => a.eventId === e.id).length }))

  const growth = Array.from({ length: 6 }, (_, i) => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - 5 + i)
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { label: `${month.slice(5)}/${month.slice(2, 4)}`, value: db.seeds.filter((s) => scope.has(s.churchId) && momentAt(s, `${month}-31`)?.stage === 'Seed').length }
  })

  const ratio = (a: number, b: number) => (b ? `${(a / b).toFixed(1)} : 1` : '—')

  return (
    <>
      <h1>Painel de Controle</h1>
      <p className="muted">{selected ? selected.name : 'Visão Global'}</p>
      <div className="grid">
        <Stat label="Total de Seeds" value={seeds.length} />
        <Stat label="Equipe Total" value={members.length} />
        <Stat label="Eventos Ativos" value={events.filter((e) => e.date >= today()).length} hint="Agendados" />
        <Stat label="Total de Presenças" value={present.length} />
        <Stat label="Proporção Seed/Equipe" value={ratio(seeds.length, members.length)} />
      </div>
      <div className="two">
        <section className="card"><h2>Frequência em Eventos</h2><p className="muted">Últimos 10 eventos</p><Bars data={frequency} /></section>
        <section className="card"><h2>Crescimento de Seeds</h2><p className="muted">Seeds ativos por mês</p><Bars data={growth} /></section>
      </div>
      <section className="card scroll">
        <h2>Comparativo por Igreja</h2>
        <table>
          <thead><tr><th>Igreja</th><th>Seeds</th><th>Equipe</th><th>Proporção</th></tr></thead>
          <tbody>
            {db.churches.filter((c) => (selected ? withHosted(selected.id).includes(c.id) : scope.has(c.id))).map((c) => {
              const s = db.seeds.filter((x) => x.churchId === c.id && current(x) === 'Seed').length
              const m = db.members.filter((x) => x.churchId === c.id && memberStage(x) === 'Equipe').length
              return <tr key={c.id}><td>{c.name}</td><td>{s}</td><td>{m}</td><td>{ratio(s, m)}</td></tr>
            })}
          </tbody>
        </table>
      </section>
    </>
  )
}

