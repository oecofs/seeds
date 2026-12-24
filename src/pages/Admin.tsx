import { useState } from 'react'
import { useApp, uid } from '../data/store'
import { FormModal, Switch, type Field } from '../ui'
import { current, memberStage } from '../lib'
import type { Church, User } from '../types'

export function Users() {
  const { db, user: me, save, remove } = useApp()
  const [editing, setEditing] = useState<User | null>(null)
  const fields: Field[] = [
    { key: 'name', label: 'Nome', required: true },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'role', label: 'Nível de Acesso', type: 'select', required: true, options: [['user', 'Usuário Padrão'], ['admin', 'Administrador Geral']] },
    { key: 'status', label: 'Status', type: 'select', required: true, options: ['Ativo', 'Inativo'] },
    { key: 'churchIds', label: 'Igrejas Associadas', type: 'multi', options: db.churches.map((c) => [c.id, c.name]) },
  ]
  return (
    <>
      <h1>Gestão de Usuários</h1>
      <div className="toolbar"><button onClick={() => setEditing({ id: uid(), name: '', email: '', role: 'user', status: 'Ativo', churchIds: [] })}>Novo Usuário</button></div>
      <section className="card scroll">
        <table>
          <thead><tr><th>Nome</th><th>Email</th><th>Acesso</th><th>Status</th><th>Igrejas</th><th>Ações</th></tr></thead>
          <tbody>
            {db.users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td><td>{u.role === 'admin' ? 'Administrador' : 'Padrão'}</td><td>{u.status}</td>
                <td>{u.role === 'admin' ? 'Todas' : db.churches.filter((c) => u.churchIds.includes(c.id)).map((c) => c.name).join(', ')}</td>
                <td>
                  <button className="ghost" onClick={() => setEditing(u)}>Editar</button>
                  {u.id !== me?.id && <button className="danger" onClick={() => confirm(`Excluir ${u.name}?`) && remove('users', u.id)}>Excluir</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {editing && (
        <FormModal title="Usuário" fields={fields} initial={editing} onClose={() => setEditing(null)} onSave={(v) => {
          if (v.id === me?.id && (v.role !== 'admin' || v.status !== 'Ativo')) return alert('Você não pode remover o seu próprio acesso.')
          if (v.role === 'user' && !v.churchIds.length) return alert('Escolha ao menos uma igreja.')
          save('users', v)
          setEditing(null)
        }} />
      )}
    </>
  )
}

export function Churches() {
  const { db, save, remove } = useApp()
  const [editing, setEditing] = useState<Church | null>(null)
  const fields: Field[] = [
    { key: 'name', label: 'Nome', required: true },
    { key: 'address', label: 'Endereço' },
    { key: 'eventHostId', label: 'Igreja Host (vazio = sede própria)', type: 'select', options: db.churches.filter((c) => c.id !== editing?.id).map((c) => [c.id, c.name]) },
    { key: 'hasSquads', label: 'Esta igreja usa squads', type: 'switch' },
  ]
  // desligar só esconde: os squads continuam guardados
  function toggleSquads(c: Church, on: boolean) {
    if (!on && db.squads.some((q) => q.churchId === c.id) && !confirm(`Desligar os squads da ${c.name}? Nada é apagado: ao religar, tudo volta.`)) return
    save('churches', { ...c, hasSquads: on })
  }
  return (
    <>
      <h1>Gerenciar Igrejas</h1>
      <div className="toolbar"><button onClick={() => setEditing({ id: uid(), name: '', address: '', eventHostId: '', hasSquads: false })}>Nova Igreja</button></div>
      <section className="card scroll">
        <table>
          <thead><tr><th>Nome</th><th>Endereço</th><th>Líderes</th><th>Seeds</th><th>Equipe</th><th>Squads</th><th>Ações</th></tr></thead>
          <tbody>
            {db.churches.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td><td>{c.address}</td>
                <td>{db.members.filter((m) => m.churchId === c.id && memberStage(m) === 'Equipe' && m.role === 'Líder').map((m) => m.name).join(', ') || '—'}</td>
                <td>{db.seeds.filter((s) => s.churchId === c.id && current(s) === 'Seed').length}</td>
                <td>{db.members.filter((m) => m.churchId === c.id && memberStage(m) === 'Equipe').length}</td>
                <td><Switch label={`Squads na ${c.name}`} on={c.hasSquads} onChange={(on) => toggleSquads(c, on)} /></td>
                <td>
                  <button className="ghost" onClick={() => setEditing(c)}>Editar</button>
                  <button className="danger" onClick={() => confirm(`Excluir ${c.name} e todos os registros dela?`) && remove('churches', c.id)}>Excluir</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {editing && <FormModal title="Igreja" fields={fields} initial={editing} onClose={() => setEditing(null)} onSave={(v) => { save('churches', v); setEditing(null) }} />}
    </>
  )
}
