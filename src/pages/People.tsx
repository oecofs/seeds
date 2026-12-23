import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, uid } from '../data/store'
import { Avatar, FormModal, Modal, type Field } from '../ui'
import { age, br, current, downloadCsv, memberChurchAt, memberStage, parseCsv, parseDate, timeline, today } from '../lib'
import type { Member, Seed } from '../types'

const SEX = ['Masculino', 'Feminino']
export const ENTRY = ['Kids 4', 'Visitante', 'Novo Membro', 'Convidado por Membro', 'Já era membro da igreja']
const COURSE = ['Não feito', 'Em progresso', 'Completo']

export const SEED_FIELDS: Field[] = [
  { key: 'photo', label: 'Foto', type: 'photo' },
  { key: 'name', label: 'Nome Completo', required: true },
  { key: 'birthDate', label: 'Data de Nascimento', type: 'date' },
  { key: 'sex', label: 'Sexo', type: 'select', options: SEX },
  { key: 'entryMethod', label: 'Método de Entrada', type: 'select', options: ENTRY },
  { key: 'guardian1', label: 'Responsável 1' },
  { key: 'phone1', label: 'Telefone 1' },
  { key: 'guardian2', label: 'Responsável 2 (opcional)' },
  { key: 'phone2', label: 'Telefone 2 (opcional)' },
  { key: 'hasAllergy', label: 'Possui alergia?', type: 'checkbox' },
  { key: 'allergyDetails', label: 'Qual alergia?' },
  { key: 'hasMedication', label: 'Toma medicação?', type: 'checkbox' },
  { key: 'medicationDetails', label: 'Qual medicação?' },
  { key: 'notes', label: 'Observações', type: 'textarea' },
]

export const MEMBER_FIELDS: Field[] = [
  { key: 'photo', label: 'Foto', type: 'photo' },
  { key: 'name', label: 'Nome Completo', required: true },
  { key: 'dateOfBirth', label: 'Data de Nascimento', type: 'date', required: true },
  { key: 'role', label: 'Função', type: 'select', options: ['Líder', 'Membro'], required: true },
  { key: 'sex', label: 'Sexo', type: 'select', options: SEX, required: true },
  { key: 'phone', label: 'Telefone' },
  { key: 'entryDate', label: 'Mês/Ano de Entrada', type: 'month' },
  { key: 'ebm', label: 'EBM', type: 'select', options: COURSE, required: true },
  { key: 'te', label: 'TE', type: 'select', options: COURSE, required: true },
]

export const emptySeed = (churchId: string): Seed => ({
  id: uid(), churchId, name: '', photo: '', birthDate: '', sex: '', entryMethod: '', guardian1: '', phone1: '', guardian2: '', phone2: '',
  hasAllergy: false, allergyDetails: '', hasMedication: false, medicationDetails: '', notes: '', squadId: '', history: [],
})
const joined = (p: Seed, date = today()): Seed => ({ ...p, history: [{ date, stage: 'Seed', churchId: p.churchId, note: p.entryMethod }] })
const emptyMember = (churchId: string): Member =>
  ({ id: uid(), churchId, name: '', photo: '', dateOfBirth: '', role: '', sex: '', phone: '', entryDate: '', ebm: '', te: '', squadId: '', history: [] })

const SEED_HEAD = ['Igreja', 'Nome', 'DataNascimento', 'Sexo', 'MetodoEntrada', 'Responsavel1', 'Telefone1', 'Responsavel2', 'Telefone2', 'TemAlergia', 'DetalhesAlergia', 'TemMedicacao', 'DetalhesMedicacao', 'Observacoes']
const MEMBER_HEAD = ['Igreja', 'Nome', 'Nascimento', 'Função', 'Sexo', 'Telefone', 'Entrada', 'EBM', 'TE']

function Importer({ kind, onClose }: { kind: 'seeds' | 'members'; onClose: () => void }) {
  const { myChurches, save } = useApp()
  const [result, setResult] = useState<string[]>([])
  async function run(file?: File) {
    if (!file) return
    const rows = parseCsv(await file.text())
    if (!rows.length) return setResult(['Arquivo vazio ou sem dados válidos.'])
    let count = 0
    const errors: string[] = []
    rows.forEach((r, i) => {
      const fail = (msg: string) => errors.push(`Linha ${i + 2}: ${msg}`)
      const church = myChurches.find((c) => c.name.toLowerCase() === r.Igreja?.toLowerCase())
      if (!church) return fail(`Igreja "${r.Igreja ?? ''}" não encontrada.`)
      const required = kind === 'seeds' ? ['Nome', 'DataNascimento', 'Responsavel1', 'Telefone1'] : ['Nome', 'Nascimento']
      const missing = required.find((k) => !r[k])
      if (missing) return fail(`"${missing}" é obrigatório.`)
      const birth = parseDate(kind === 'seeds' ? r.DataNascimento : r.Nascimento)
      if (!birth) return fail('Data inválida (use dd/mm/aaaa).')
      if (kind === 'seeds') {
        save('seeds', joined({
          ...emptySeed(church.id), name: r.Nome, birthDate: birth, sex: r.Sexo || 'Masculino', entryMethod: r.MetodoEntrada || 'Novo Membro',
          guardian1: r.Responsavel1, phone1: r.Telefone1, guardian2: r.Responsavel2 ?? '', phone2: r.Telefone2 ?? '',
          hasAllergy: r.TemAlergia === 'Sim', allergyDetails: r.DetalhesAlergia ?? '',
          hasMedication: r.TemMedicacao === 'Sim', medicationDetails: r.DetalhesMedicacao ?? '', notes: r.Observacoes ?? '',
        }))
      } else {
        const course = (v?: string) => (v === 'Sim' ? 'Completo' : v === 'Cursando' ? 'Em progresso' : 'Não feito')
        save('members', {
          ...emptyMember(church.id), name: r.Nome, dateOfBirth: birth, role: r['Função'] || 'Membro', sex: r.Sexo || 'Masculino',
          phone: r.Telefone ?? '', entryDate: r.Entrada ?? '', ebm: course(r.EBM), te: course(r.TE),
        })
      }
      count++
    })
    setResult([`${count} registro(s) importado(s).`, ...errors])
  }
  return (
    <Modal title="Importar CSV" onClose={onClose}>
      <p className="muted">Separado por ponto e vírgula. Use o botão "Baixar Modelo".</p>
      <input type="file" accept=".csv" onChange={(e) => { run(e.target.files?.[0]); e.target.value = '' }} />
      {result.map((m, i) => <p key={i}>{m}</p>)}
    </Modal>
  )
}

export function Seeds() {
  const { db, scope, selected, myChurches, admin, save, remove } = useApp()
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<string[]>([])
  const [view, setView] = useState('Ativos')
  const [editing, setEditing] = useState<Seed | null>(null)
  const [importing, setImporting] = useState(false)
  const toggle = (f: string) => setFilters((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]))

  const list = db.seeds.filter((s) => {
    const ages = filters.filter((f) => f.endsWith('anos')).map((f) => parseInt(f))
    const sexes = filters.flatMap((f) => (f === 'Meninos' ? ['Masculino'] : f === 'Meninas' ? ['Feminino'] : []))
    const stage = current(s)
    const inView = view === 'Ativos' ? stage === 'Seed' : view === 'Todos' ? stage !== 'Visitante' : stage === view
    return inView && scope.has(s.churchId) && s.name.toLowerCase().includes(search.toLowerCase())
      && (!ages.length || ages.includes(age(s.birthDate) ?? -1))
      && (!sexes.length || sexes.includes(s.sex))
      && (!filters.includes('Alérgicos') || s.hasAllergy)
  }).sort((a, b) => a.name.localeCompare(b.name))

  const church = (id: string) => db.churches.find((c) => c.id === id)?.name ?? ''
  const fields: Field[] = [
    { key: 'churchId', label: 'Igreja', type: 'select', required: true, options: myChurches.map((c) => [c.id, c.name]) },
    { key: 'joinDate', label: 'Data de entrada no Seeds', type: 'date', required: true },
    ...SEED_FIELDS,
  ]

  return (
    <>
      <h1>Seeds</h1>
      <div className="toolbar">
        <button onClick={() => setEditing(emptySeed(selected?.id ?? ''))}>Novo Seed</button>
        <button className="ghost" onClick={() => setImporting(true)}>Importar Seeds</button>
        <button className="ghost" onClick={() => downloadCsv('modelo-seeds.csv', [SEED_HEAD])}>Baixar Modelo</button>
        <button className="ghost" onClick={() => downloadCsv('seeds.csv', [SEED_HEAD, ...list.map((s) => [church(s.churchId), s.name, br(s.birthDate), s.sex, s.entryMethod, s.guardian1, s.phone1, s.guardian2, s.phone2, s.hasAllergy ? 'Sim' : 'Não', s.allergyDetails, s.hasMedication ? 'Sim' : 'Não', s.medicationDetails, s.notes])])}>Exportar Filtrados</button>
      </div>
      <div className="toolbar" role="group" aria-label="Situação">
        {['Ativos', 'Winner', 'Saiu', 'Outra sede', 'Outra igreja', 'Todos'].map((v) => <button key={v} className={view === v ? 'chip on' : 'chip'} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>)}
      </div>
      <input aria-label="Buscar por nome" placeholder="Buscar por nome..." value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="toolbar">
        {['11 anos', '12 anos', '13 anos', 'Alérgicos', 'Meninos', 'Meninas'].map((f) => (
          <button key={f} className={filters.includes(f) ? 'chip on' : 'chip'} aria-pressed={filters.includes(f)} onClick={() => toggle(f)}>{f}</button>
        ))}
      </div>
      <section className="card scroll">
        <table>
          <thead><tr><th>Seed</th><th>Idade</th><th>Método de Entrada</th><th>Ações</th></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td>
                  <div className="who"><Avatar name={s.name} photo={s.photo} />
                    <div><Link to={`/pessoas/${s.id}`}>{s.name}</Link>{s.hasAllergy && <span className="tag">Alergia</span>}{current(s) !== 'Seed' && <span className="tag">{current(s)}</span>}
                      <small>{church(s.churchId)} · {db.squads.find((q) => q.id === s.squadId)?.name ?? 'Sem squad'}</small></div>
                  </div>
                </td>
                <td>{age(s.birthDate) ?? '—'}</td><td>{s.entryMethod}</td>
                <td>
                  <Link to={`/pessoas/${s.id}`}>Ver histórico</Link>
                  {admin && <button className="danger" onClick={() => confirm(`Excluir ${s.name}?`) && remove('seeds', s.id)}>Excluir</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted">Nenhum Seed encontrado.</p>}
      </section>
      {editing && <FormModal title="Novo Seed" fields={fields} initial={{ ...editing, joinDate: today() }} onClose={() => setEditing(null)}
        onSave={({ joinDate, ...v }) => { save('seeds', joined(v, joinDate)); setEditing(null) }} />}
      {importing && <Importer kind="seeds" onClose={() => setImporting(false)} />}
    </>
  )
}

export function Team() {
  const { db, scope, selected, myChurches, save, remove } = useApp()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Todos')
  const [view, setView] = useState('Ativos')
  const [editing, setEditing] = useState<Member | null>(null)
  const [importing, setImporting] = useState(false)

  const list = db.members.filter((m) =>
    scope.has(m.churchId) && (view === 'Todos' || memberStage(m) === (view === 'Ativos' ? 'Equipe' : view)) && m.name.toLowerCase().includes(search.toLowerCase())
    && (filter === 'Todos' || (filter === 'Líderes' && m.role === 'Líder') || (filter === 'Membros' && m.role === 'Membro')
      || (filter === 'EBM' && m.ebm === 'Completo') || (filter === 'TE' && m.te === 'Completo')),
  ).sort((a, b) => a.name.localeCompare(b.name))

  // presença nos últimos 10 eventos realizados da igreja da pessoa
  const frequency = (m: Member) => {
    const events = db.events.filter((e) => e.churchId && e.churchId === memberChurchAt(m, e.date) && e.date <= today()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
    if (!events.length) return '—'
    const went = events.filter((e) => db.attendances.some((a) => a.eventId === e.id && a.personId === m.id && a.present)).length
    return `${Math.round((went / events.length) * 100)}%`
  }
  const fields: Field[] = [{ key: 'churchId', label: 'Igreja', type: 'select', required: true, options: myChurches.map((c) => [c.id, c.name]) }, ...MEMBER_FIELDS]

  return (
    <>
      <h1>Equipe</h1>
      <div className="toolbar">
        <button onClick={() => setEditing(emptyMember(selected?.id ?? ''))}>Novo Membro</button>
        <button className="ghost" onClick={() => setImporting(true)}>Importar Equipe</button>
        <button className="ghost" onClick={() => downloadCsv('modelo-equipe.csv', [MEMBER_HEAD])}>Baixar Modelo (csv)</button>
      </div>
      <input aria-label="Buscar nome" placeholder="Buscar nome..." value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="toolbar">
        {['Todos', 'Líderes', 'Membros', 'EBM', 'TE'].map((f) => <button key={f} className={filter === f ? 'chip on' : 'chip'} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      <div className="toolbar" role="group" aria-label="Situação">
        {['Ativos', 'Saiu', 'Outra sede', 'Outra igreja', 'Todos'].map((v) => <button key={v} className={view === v ? 'chip on' : 'chip'} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>)}
      </div>
      <section className="card scroll">
        <table>
          <thead><tr><th>Membro</th><th>Idade</th><th>Função</th><th>Frequência</th><th>Ações</th></tr></thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id}>
                <td><div className="who"><Avatar name={m.name} photo={m.photo} /><div><Link to={`/equipe/${m.id}`}>{m.name}</Link>{memberStage(m) !== 'Equipe' && <span className="tag">{memberStage(m)}</span>}<small>{db.churches.find((c) => c.id === m.churchId)?.name}{db.squads.filter((q) => q.id === m.squadId).map((q) => ` · ${q.name}`)}</small></div></div></td>
                <td>{age(m.dateOfBirth) ?? '—'}</td><td>{m.role}</td><td>{frequency(m)}</td>
                <td>
                  <Link to={`/equipe/${m.id}`}>Ver histórico</Link>
                  <button className="danger" onClick={() => confirm(`Excluir ${m.name}?`) && remove('members', m.id)}>Excluir</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted">Nenhum membro encontrado.</p>}
      </section>
      {editing && <FormModal title="Membro da equipe" fields={fields} initial={editing} onClose={() => setEditing(null)} onSave={(v) => { save('members', v); setEditing(null) }} />}
      {importing && <Importer kind="members" onClose={() => setImporting(false)} />}
    </>
  )
}

export function Visitors() {
  const { db, scope } = useApp()
  const [search, setSearch] = useState('')
  const list = db.seeds
    .filter((p) => scope.has(p.churchId) && p.history.some((h) => h.stage === 'Visitante') && p.name.toLowerCase().includes(search.toLowerCase()))
    .map((p) => {
      const visits = db.attendances.filter((a) => a.personId === p.id && a.present && a.visitor).length
      return { p, visits, first: timeline(p)[0].date }
    })
    .sort((a, b) => b.first.localeCompare(a.first))
  return (
    <>
      <h1>Visitantes</h1>
      <p className="muted">Todos que chegaram como visitantes, inclusive quem depois virou Seed. Novos visitantes entram pelo check-in do evento.</p>
      <input aria-label="Buscar visitante" placeholder="Buscar nome..." value={search} onChange={(e) => setSearch(e.target.value)} />
      <section className="card scroll">
        <table>
          <thead><tr><th>Nome</th><th>Primeira visita</th><th>Visitas</th><th>Situação hoje</th></tr></thead>
          <tbody>
            {list.map(({ p, visits, first }) => (
              <tr key={p.id}><td><div className="who"><Avatar name={p.name} photo={p.photo} /><Link to={`/pessoas/${p.id}`}>{p.name}</Link></div></td><td>{br(first)}</td><td>{visits}</td><td>{current(p)}</td></tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted">Nenhum visitante.</p>}
      </section>
    </>
  )
}
