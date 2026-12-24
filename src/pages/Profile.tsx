import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp } from '../data/store'
import { Avatar, FormModal, type Field } from '../ui'
import { age, br, current, memberStage, timeline, today } from '../lib'
import type { Moment, Seed, Stage } from '../types'
import { ENTRY, MEMBER_FIELDS, SEED_FIELDS } from './People'

type Action = { label: string; stage?: Stage; transfer?: boolean }
const OTHER = 'fora'

export function Profile() {
  const { id } = useParams()
  const { db, scope, save } = useApp()
  const [editing, setEditing] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const p = db.seeds.find((x) => x.id === id && scope.has(x.churchId))
  if (!p) return <p>Pessoa não encontrada nesta igreja. <Link to="/seeds">Voltar</Link></p>

  const stage = current(p)
  const church = (c?: string) => db.churches.find((x) => x.id === c)?.name ?? ''
  const usesSquads = !!db.churches.find((c) => c.id === p.churchId)?.hasSquads
  const squads = usesSquads ? db.squads.filter((q) => q.churchId === p.churchId) : []
  const presences = db.attendances.filter((a) => a.personId === p.id && a.present)
    .flatMap((a) => db.events.filter((e) => e.id === a.eventId).map((e) => ({ a, e })))
    .sort((x, y) => y.e.date.localeCompare(x.e.date))

  // Winner é automático; quem já fez 14 anos não entra nem volta para o Seeds
  const young = (age(p.birthDate) ?? 0) < 14
  const actions: Action[] =
    stage === 'Winner' ? []
    : stage === 'Visitante' ? [...(young ? [{ label: 'Virar Seed', stage: 'Seed' } as Action] : []), { label: 'Não voltou', stage: 'Saiu' }]
    : stage === 'Seed' ? [{ label: 'Mudou de sede', transfer: true }, { label: 'Foi para outra igreja', stage: 'Outra igreja' }, { label: 'Saiu', stage: 'Saiu' }]
    : young ? [{ label: 'Voltou para o Seeds', stage: 'Seed' }] : []

  const actionFields: Field[] = [
    { key: 'date', label: 'Data', type: 'date', required: true },
    ...(action?.transfer ? [{ key: 'to', label: 'Nova sede', type: 'select', required: true, options: [...db.churches.filter((c) => c.id !== p.churchId).map((c) => [c.id, c.name] as [string, string]), [OTHER, 'Outra Mananciais fora do sistema']] } as Field] : []),
    ...(action?.stage === 'Seed' && stage === 'Visitante' ? [{ key: 'entry', label: 'Como entrou', type: 'select', required: true, options: ENTRY } as Field] : []),
    { key: 'note', label: 'Observação', type: 'textarea' },
  ]

  function apply(v: { date: string; to?: string; entry?: string; note: string }) {
    const last = timeline(p!).pop()
    if (v.date > today() || (last && v.date < last.date)) return alert(`A data precisa ficar entre ${br(last?.date ?? today())} e hoje.`)
    const inside = action!.transfer && v.to !== OTHER
    const step: Moment = inside
      ? { date: v.date, stage: 'Seed', churchId: v.to!, fromChurchId: p!.churchId, note: v.note }
      : { date: v.date, stage: action!.transfer ? 'Outra sede' : action!.stage!, churchId: p!.churchId, note: v.entry || v.note }
    const next: Seed = { ...p!, history: [...p!.history, step], entryMethod: v.entry ?? p!.entryMethod }
    if (inside) Object.assign(next, { churchId: v.to, squadId: '' })
    if (step.stage !== 'Seed') next.squadId = ''
    save('seeds', next)
    setAction(null)
  }

  const describe = (h: Moment) =>
    h.fromChurchId ? `Mudou de ${church(h.fromChurchId)} para ${church(h.churchId)}`
    : { Visitante: 'Chegou como visitante', Seed: 'Entrou no Seeds', Equipe: 'Entrou na equipe', Winner: 'Virou Winner', 'Outra sede': 'Mudou para outra Mananciais', 'Outra igreja': 'Foi para outra igreja', Saiu: 'Saiu' }[h.stage]

  return (
    <>
      <Link to={stage === 'Visitante' ? '/visitantes' : '/seeds'}>← Voltar</Link>
      <section className="card profile who">
        <Avatar name={p.name} photo={p.photo} />
        <div>
          <h1>{p.name}</h1>
          <p className="muted">{stage} · {church(p.churchId)} · {age(p.birthDate) ?? '?'} anos{usesSquads && ` · ${squads.find((q) => q.id === p.squadId)?.name ?? 'Sem squad'}`}</p>
          {p.hasAllergy && <p className="error">Alergia: {p.allergyDetails || 'não detalhada'}</p>}
          {p.hasMedication && <p className="error">Medicação: {p.medicationDetails || 'não detalhada'}</p>}
          {p.guardian1 && <p>{p.guardian1} {p.phone1}</p>}
        </div>
      </section>
      <div className="toolbar">
        <button onClick={() => setEditing(true)}>Editar cadastro e foto</button>
        {actions.map((a) => <button key={a.label} className="ghost" onClick={() => setAction(a)}>{a.label}</button>)}
      </div>
      <section className="card">
        <h2>Trajetória</h2>
        <ul className="timeline">
          {timeline(p).map((h, i) => <li key={i}><b>{br(h.date)}</b> {describe(h)}{h.note && ` · ${h.note}`}<small>{church(h.churchId)}</small></li>)}
        </ul>
      </section>
      <section className="card scroll">
        <h2>Presenças ({presences.length})</h2>
        <table>
          <thead><tr><th>Data</th><th>Evento</th><th>Como</th><th>Squad</th></tr></thead>
          <tbody>
            {presences.map(({ a, e }) => (
              <tr key={a.id}><td>{br(e.date)}</td><td><Link to={`/eventos/${e.id}`}>{e.title}</Link></td><td>{a.visitor ? 'Visitante' : 'Seed'}</td><td>{e.hasSquad ? (a.present && a.squadId ? 'Participou' : 'Não') : '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      {editing && <FormModal title="Editar cadastro" initial={p} onClose={() => setEditing(false)} onSave={(v) => { save('seeds', v); setEditing(false) }}
        fields={[...SEED_FIELDS, ...(usesSquads ? [{ key: 'squadId', label: 'Squad', type: 'select', options: squads.map((q) => [q.id, q.name]) } as Field] : [])]} />}
      {action && <FormModal title={action.label} fields={actionFields} initial={{ date: today(), to: '', entry: stage === 'Visitante' ? 'Visitante' : undefined, note: '' }} onClose={() => setAction(null)} onSave={apply} />}
    </>
  )
}

export function MemberProfile() {
  const { id } = useParams()
  const { db, scope, save } = useApp()
  const [editing, setEditing] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const m = db.members.find((x) => x.id === id && scope.has(x.churchId))
  if (!m) return <p>Membro não encontrado nesta igreja. <Link to="/equipe">Voltar</Link></p>

  const church = db.churches.find((c) => c.id === m.churchId)
  const squads = church?.hasSquads ? db.squads.filter((q) => q.churchId === m.churchId) : []
  const squad = squads.find((q) => q.id === m.squadId)
  const presences = db.attendances.filter((a) => a.personId === m.id && a.present)
    .flatMap((a) => db.events.filter((e) => e.id === a.eventId).map((e) => ({ a, e })))
    .sort((x, y) => y.e.date.localeCompare(x.e.date))
  const month = (text: string) => text.split('-').reverse().join('/')

  const stage = memberStage(m)
  const churchName = (c?: string) => db.churches.find((x) => x.id === c)?.name ?? ''
  const actions: Action[] = stage === 'Equipe'
    ? [{ label: 'Não está mais na equipe', stage: 'Saiu' }, { label: 'Mudou de sede', transfer: true }, { label: 'Foi para outra igreja', stage: 'Outra igreja' }]
    : [{ label: 'Voltou para a equipe', stage: 'Equipe' }]
  const actionFields: Field[] = [
    { key: 'date', label: 'Data', type: 'date', required: true },
    ...(action?.transfer ? [{ key: 'to', label: 'Nova sede', type: 'select', required: true, options: [...db.churches.filter((c) => c.id !== m.churchId).map((c) => [c.id, c.name] as [string, string]), [OTHER, 'Outra Mananciais fora do sistema']] } as Field] : []),
    { key: 'note', label: 'Observação', type: 'textarea' },
  ]

  function apply(v: { date: string; to?: string; note: string }) {
    const since = m!.history.at(-1)?.date ?? (m!.entryDate ? `${m!.entryDate}-01` : '')
    if (v.date > today() || v.date < since) return alert(since ? `A data precisa ficar entre ${br(since)} e hoje.` : 'A data não pode ser no futuro.')
    const inside = action!.transfer && v.to !== OTHER
    const step: Moment = inside
      ? { date: v.date, stage: 'Equipe', churchId: v.to!, fromChurchId: m!.churchId, note: v.note }
      : { date: v.date, stage: action!.transfer ? 'Outra sede' : action!.stage!, churchId: m!.churchId, note: v.note }
    save('members', { ...m!, history: [...m!.history, step], churchId: step.churchId, squadId: inside || step.stage !== 'Equipe' ? '' : m!.squadId })
    setAction(null)
  }

  const describe = (h: Moment) =>
    h.fromChurchId ? `Mudou de ${churchName(h.fromChurchId)} para ${churchName(h.churchId)}`
    : ({ Equipe: 'Voltou para a equipe', 'Outra sede': 'Mudou para outra Mananciais', 'Outra igreja': 'Foi para outra igreja', Saiu: 'Saiu da equipe' } as Record<string, string>)[h.stage]

  return (
    <>
      <Link to="/equipe">← Voltar</Link>
      <section className="card profile who">
        <Avatar name={m.name} photo={m.photo} />
        <div>
          <h1>{m.name}</h1>
          <p className="muted">{stage !== 'Equipe' && <span className="tag">{stage}</span>} {m.role} · {church?.name} · {age(m.dateOfBirth) ?? '?'} anos{church?.hasSquads && ` · ${squad?.name ?? 'Sem squad'}`}</p>
          <p>{m.phone}</p>
          <p>EBM: {m.ebm || '—'} · TE: {m.te || '—'}</p>
        </div>
      </section>
      <div className="toolbar">
        <button onClick={() => setEditing(true)}>Editar cadastro e foto</button>
        {actions.map((a) => <button key={a.label} className="ghost" onClick={() => setAction(a)}>{a.label}</button>)}
      </div>
      <section className="card">
        <h2>Trajetória</h2>
        <ul className="timeline">
          <li><b>{m.entryDate ? month(m.entryDate) : 'Data não informada'}</b> Entrou na equipe</li>
          {presences.length > 0 && <li><b>{br(presences[presences.length - 1].e.date)}</b> Primeira presença registrada</li>}
          {m.history.map((h, i) => <li key={i}><b>{br(h.date)}</b> {describe(h)}{h.note && ` · ${h.note}`}</li>)}
        </ul>
      </section>
      <section className="card scroll">
        <h2>Presenças ({presences.length})</h2>
        <table>
          <thead><tr><th>Data</th><th>Evento</th><th>Squad</th></tr></thead>
          <tbody>
            {presences.map(({ a, e }) => (
              <tr key={a.id}><td>{br(e.date)}</td><td><Link to={`/eventos/${e.id}`}>{e.title}</Link></td><td>{e.hasSquad && a.squadId ? (a.present ? 'Participou' : 'Não') : '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      {editing && <FormModal title="Editar membro" initial={m} onClose={() => setEditing(false)} onSave={(v) => { save('members', v); setEditing(false) }}
        fields={[...MEMBER_FIELDS, ...(church?.hasSquads ? [{ key: 'squadId', label: 'Squad que lidera', type: 'select', options: squads.map((q) => [q.id, q.name]) } as Field] : [])]} />}
      {action && <FormModal title={action.label} fields={actionFields} initial={{ date: today(), to: '', note: '' }} onClose={() => setAction(null)} onSave={apply} />}
    </>
  )
}
