import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp, uid } from '../data/store'
import { Avatar, FormModal, type Field } from '../ui'
import { emptySeed } from './People'
import { Gallery } from './Gallery'
import { br, memberChurchAt, momentAt, today } from '../lib'
import type { Attendance, Event, Seed } from '../types'

const CATEGORIES = ['Culto', 'Hangout', 'Show de Talentos', 'Reunião', 'Outro']
const GENERAL = ['Camp', 'Connection'] // eventos gerais: só administrador

function useEventForm() {
  const { admin, myChurches } = useApp()
  const usesSquads = myChurches.some((c) => c.hasSquads)
  const fields: Field[] = [
    { key: 'title', label: 'Título do Evento', required: true },
    { key: 'date', label: 'Data', type: 'date', required: true },
    { key: 'time', label: 'Horário', type: 'time', required: true },
    { key: 'category', label: 'Categoria', type: 'select', required: true, options: admin ? [...CATEGORIES, ...GENERAL] : CATEGORIES },
    { key: 'churchId', label: 'Igreja (ignorada em Camp e Connection)', type: 'select', options: myChurches.map((c) => [c.id, c.name]) },
    { key: 'location', label: 'Local' },
    ...(usesSquads ? [{ key: 'hasSquad', label: 'Este evento vai ter squad?', type: 'checkbox' } as Field] : []),
    { key: 'description', label: 'Descrição', type: 'textarea' },
  ]
  const normalize = (e: Event): Event => ({ ...e, churchId: GENERAL.includes(e.category) ? '' : e.churchId || myChurches[0]?.id || '' })
  return { fields, normalize }
}

export function Events() {
  const { db, scope, selected, save } = useApp()
  const [tab, setTab] = useState('Próximos')
  const [search, setSearch] = useState('')
  const [month, setMonth] = useState(today().slice(0, 7))
  const [editing, setEditing] = useState<Event | null>(null)
  const { fields, normalize } = useEventForm()

  const list = db.events
    .filter((e) => (!e.churchId || scope.has(e.churchId)) && e.title.toLowerCase().includes(search.toLowerCase()))
    .filter((e) => (tab === 'Calendário' ? e.date.startsWith(month) : tab === 'Próximos' ? e.date >= today() : e.date < today()))
    .sort((a, b) => (tab === 'Passados' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))

  const [y, m] = month.split('-').map(Number)
  const blanks = new Date(y, m - 1, 1).getDay()
  const days = new Date(y, m, 0).getDate()

  return (
    <>
      <h1>Eventos</h1>
      <div className="toolbar">
        <button onClick={() => setEditing({ id: uid(), churchId: selected?.id ?? '', title: '', date: today(), time: '19:00', category: '', location: '', description: '', hasSquad: false })}>Novo Evento</button>
        {['Calendário', 'Próximos', 'Passados'].map((t) => <button key={t} className={tab === t ? 'chip on' : 'chip'} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <input aria-label="Buscar evento" placeholder="Buscar evento..." value={search} onChange={(e) => setSearch(e.target.value)} />
      {tab === 'Calendário' && (
        <section className="card">
          <label>Mês <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
          <div className="calendar">
            {['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((d) => <b key={d}>{d}</b>)}
            {Array.from({ length: blanks }, (_, i) => <div key={'b' + i} />)}
            {Array.from({ length: days }, (_, i) => {
              const date = `${month}-${String(i + 1).padStart(2, '0')}`
              return <div key={date}>{i + 1}{list.filter((e) => e.date === date).map((e) => <Link key={e.id} to={`/eventos/${e.id}`}>{e.title}</Link>)}</div>
            })}
          </div>
        </section>
      )}
      {list.map((e) => (
        <Link key={e.id} className="card row" to={`/eventos/${e.id}`}>
          <b>{br(e.date)} {e.time}</b><span>{e.title}<small>{db.churches.find((c) => c.id === e.churchId)?.name ?? 'Evento geral'}</small></span><span className="tag">{e.category}{e.hasSquad ? ' · Squad' : ''}{Object.keys(e.galleries ?? {}).some((c) => scope.has(c)) ? ' · Fotos' : ''}</span>
        </Link>
      ))}
      {!list.length && <p className="muted">Nenhum evento.</p>}
      {editing && <FormModal title="Novo Evento" fields={fields} initial={editing} onClose={() => setEditing(null)} onSave={(v) => { save('events', normalize(v)); setEditing(null) }} />}
    </>
  )
}

export function CheckIn() {
  const { id } = useParams()
  const { db, scope, selected, admin, save, remove, withHosted } = useApp()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [visitor, setVisitor] = useState('')
  const [editing, setEditing] = useState(false)
  const { fields, normalize } = useEventForm()

  const event = db.events.find((e) => e.id === id && (!e.churchId || scope.has(e.churchId)))
  if (!event) return <p>Evento não encontrado. <Link to="/eventos">Voltar</Link></p>

  const talent = event.category === 'Show de Talentos'
  const canEdit = admin || !GENERAL.includes(event.category)
  const list = db.attendances.filter((a) => a.eventId === event.id)
  const find = (personId: string) => list.find((a) => a.personId === personId)
  const match = (name: string) => name.toLowerCase().includes(search.toLowerCase())
  // num evento de uma igreja só entram a própria e as que a têm como host
  // em evento geral, cada igreja marca só os seus (administrador em visão global vê todas)
  const churches = new Set(event.churchId ? withHosted(event.churchId) : selected ? [selected.id] : [...scope])
  const inEvent = <T extends { churchId: string }>(p: T) => scope.has(p.churchId) && churches.has(p.churchId)
  // situação da pessoa no dia do evento (quem foi cadastrado depois aparece pela situação mais antiga)
  const stageThen = (p: Seed) => (momentAt(p, event.date) ?? momentAt(p, '9999'))?.stage

  const blank = (type: Attendance['type'], personId: string): Attendance => {
    const p = db.seeds.find((x) => x.id === personId)
    const squadId = (type === 'team' ? db.members.find((x) => x.id === personId)?.squadId : p?.squadId) ?? ''
    return {
      id: uid(), eventId: event.id, type, personId, present: false, visitor: !!p && stageThen(p) === 'Visitante',
      squadId, squadPresent: false, isParticipant: false, talentDetails: '',
    }
  }
  const change = (type: Attendance['type'], personId: string, patch: Partial<Attendance>) =>
    save('attendances', { ...(find(personId) ?? blank(type, personId)), ...patch })

  const teens = db.seeds.filter((p) => find(p.id) || (inEvent(p) && stageThen(p) === 'Seed'))
    .filter((p) => scope.has(p.churchId) && (event.churchId || churches.has(p.churchId)) && match(p.name) && !find(p.id)?.visitor)
  const visitors = db.seeds.filter((p) => scope.has(p.churchId) && (event.churchId || churches.has(p.churchId)) && match(p.name) && (find(p.id)?.visitor || (!find(p.id) && inEvent(p) && stageThen(p) === 'Visitante')))
  const groups = [
    { title: 'Seeds', type: 'seed' as const, people: teens },
    { title: 'Visitantes', type: 'seed' as const, people: visitors },
    { title: 'Equipe', type: 'team' as const, people: db.members.filter((m) => {
      const at = memberChurchAt(m, event.date)
      const active = !!at && inEvent({ churchId: at })
      // quem já tem registro continua na lista, mesmo tendo saído depois
      return (active || (!!find(m.id) && (!!event.churchId || inEvent(m)))) && match(m.name)
    }) },
  ]

  function addVisitor() {
    const name = visitor.trim()
    if (!name) return
    if (!event!.churchId && !selected) return alert('Escolha a igreja no topo da tela para adicionar um visitante.')
    const churchId = event!.churchId && scope.has(event!.churchId) ? event!.churchId : (selected?.id ?? [...scope][0])
    const known = db.seeds.find((p) => scope.has(p.churchId) && p.name.toLowerCase() === name.toLowerCase())
    if (known) {
      if (!confirm(`Já existe "${known.name}" no cadastro. Marcar presença nessa pessoa?`)) return
      change('seed', known.id, { present: true })
    } else {
      const person: Seed = { ...emptySeed(churchId), name, history: [{ date: event!.date, stage: 'Visitante', churchId, note: event!.title }] }
      save('seeds', person)
      save('attendances', { ...blank('seed', person.id), present: true, visitor: true })
    }
    setVisitor('')
  }

  // squads: quem está presente no evento aparece no squad em que estava no dia
  const squadRows = db.squads.filter((q) => churches.has(q.churchId) && scope.has(q.churchId) && db.churches.some((c) => c.id === q.churchId && c.hasSquads)).map((q) => ({
    q,
    people: db.seeds.filter((p) => {
      const a = find(p.id)
      return a ? a.squadId === q.id && match(p.name) : p.squadId === q.id && stageThen(p) === 'Seed' && match(p.name)
    }),
    leaders: db.members.filter((m) => (find(m.id)?.squadId ?? m.squadId) === q.id && match(m.name)),
  }))

  return (
    <>
      <Link to="/eventos">← Eventos</Link>
      <h1>{event.title}</h1>
      <p className="muted">{br(event.date)} às {event.time} · {event.category} · {event.location}</p>
      {event.description && <p>{event.description}</p>}
      {canEdit && (
        <div className="toolbar">
          <button className="ghost" onClick={() => setEditing(true)}>Editar evento</button>
          <button className="danger" onClick={() => { if (confirm(`Excluir o evento "${event.title}"?`)) { remove('events', event.id); navigate('/eventos') } }}>Excluir</button>
        </div>
      )}
      <Gallery event={event} churchIds={event.churchId ? [event.churchId] : [...churches]} />
      {/* atalhos para não rolar a lista inteira no celular */}
      <div className="toolbar jumps">
        {['Seeds', 'Visitantes', 'Equipe', ...(event.hasSquad ? ['Squads'] : [])].map((t) => (
          <button key={t} type="button" className="chip" onClick={() => document.getElementById(`sec-${t}`)?.scrollIntoView({ behavior: 'smooth' })}>{t}</button>
        ))}
      </div>
      <input aria-label="Buscar no check-in" placeholder="Buscar nome..." value={search} onChange={(e) => setSearch(e.target.value)} />

      {!event.churchId && <p className="card">Evento geral: cada igreja marca quem da sua lista foi.</p>}
      {groups.map((g) => (
        <section className="card anchor" key={g.title} id={`sec-${g.title}`}>
          <h2>{g.title} ({g.people.filter((p) => find(p.id)?.present).length} presentes)</h2>
          {g.people.map((p) => {
            const a = find(p.id)
            return (
              <div className="person" key={p.id}>
                <label className="check"><input type="checkbox" checked={!!a?.present} onChange={(e) => change(g.type, p.id, { present: e.target.checked, ...(e.target.checked ? {} : { squadPresent: false }) })} />
                  <Avatar name={p.name} photo={p.photo} />{p.name}{!event.churchId && <small>{db.churches.find((c) => c.id === p.churchId)?.name}</small>}</label>
                <Link to={g.type === 'seed' ? `/pessoas/${p.id}` : `/equipe/${p.id}`}>Histórico</Link>
                {talent && <label className="check"><input type="checkbox" checked={!!a?.isParticipant} onChange={(e) => change(g.type, p.id, { isParticipant: e.target.checked })} />Vai se apresentar</label>}
                {talent && a?.isParticipant && <input aria-label={`Talento de ${p.name}`} placeholder="Qual talento?" value={a.talentDetails} onChange={(e) => change(g.type, p.id, { talentDetails: e.target.value })} />}
              </div>
            )
          })}
          {!g.people.length && <p className="muted">Ninguém na lista.</p>}
          {g.title === 'Visitantes' && (
            <form className="toolbar" onSubmit={(e) => { e.preventDefault(); addVisitor() }}>
              <input aria-label="Nome do novo visitante" placeholder="Nome e sobrenome do novo visitante" value={visitor} onChange={(e) => setVisitor(e.target.value)} />
              <button type="submit">Adicionar</button>
            </form>
          )}
        </section>
      ))}

      {event.hasSquad && (
        <>
          <h2 id="sec-Squads" className="anchor">Squads</h2>
          {squadRows.map(({ q, people, leaders }) => (
            <section className="card" key={q.id}>
              <h2>{q.name} ({people.filter((p) => find(p.id)?.squadPresent).length} de {people.length} Seeds)</h2>
              {people.map((p) => (
                <div className="person" key={p.id}>
                  <label className="check"><input type="checkbox" checked={!!find(p.id)?.squadPresent}
                    onChange={(e) => change('seed', p.id, { squadPresent: e.target.checked, ...(e.target.checked ? { present: true, squadId: q.id } : {}) })} />{p.name}</label>
                </div>
              ))}
              {!people.length && <p className="muted">Nenhum Seed neste squad.</p>}
              {leaders.length > 0 && <p><b>Líderes</b></p>}
              {leaders.map((m) => (
                <div className="person" key={m.id}>
                  <label className="check"><input type="checkbox" checked={!!find(m.id)?.squadPresent}
                    onChange={(e) => change('team', m.id, { squadPresent: e.target.checked, ...(e.target.checked ? { present: true, squadId: q.id } : {}) })} />{m.name}</label>
                </div>
              ))}
            </section>
          ))}
          {!squadRows.length && <p className="muted">Nenhum squad criado. <Link to="/squads">Criar squads</Link></p>}
        </>
      )}

      {editing && <FormModal title="Editar Evento" fields={fields} initial={event} onClose={() => setEditing(false)} onSave={(v) => { save('events', normalize(v)); setEditing(false) }} />}
    </>
  )
}
