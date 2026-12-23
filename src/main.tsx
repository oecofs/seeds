import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { StoreProvider, useApp } from './data/store'
import { Dashboard } from './pages/Dashboard'
import { Reports } from './pages/Reports'
import { Squads } from './pages/Squads'
import { MemberProfile, Profile } from './pages/Profile'
import { Seeds, Team, Visitors } from './pages/People'
import { CheckIn, Events } from './pages/Events'
import { Churches, Users } from './pages/Admin'
import './styles.css'

function Login() {
  const { db, login, reset } = useApp()
  const navigate = useNavigate()
  return (
    <div className="center">
      <div className="card login">
        <h1 className="logo">SEEDS</h1>
        <p className="muted">Demonstração com dados fictícios. Não há senha: escolha um perfil.</p>
        {db.users.filter((u) => u.status === 'Ativo').map((u) => (
          <button key={u.id} onClick={() => { navigate('/'); login(u.id) }}>Entrar como {u.name}</button>
        ))}
        <button className="ghost" onClick={() => confirm('Apagar as alterações e voltar aos dados de exemplo?') && reset()}>Restaurar dados de exemplo</button>
      </div>
    </div>
  )
}

function App() {
  const { user, admin, myChurches, selected, selectChurch, logout } = useApp()
  if (!user) return <Login />
  const usesSquads = (selected ? [selected] : myChurches).some((c) => c.hasSquads)
  const links = [['/', 'Dashboard'], ['/seeds', 'Seeds'], ['/visitantes', 'Visitantes'], ...(usesSquads ? [['/squads', 'Squads']] : []), ['/equipe', 'Equipe'], ['/eventos', 'Eventos'], ['/relatorios', 'Relatórios'],
    ...(admin ? [['/admin/users', 'Usuários'], ['/admin/churches', 'Igrejas']] : [])]
  return (
    <div className="layout">
      <aside>
        <div className="logo">SEEDS</div>
        <nav>{links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}</nav>
      </aside>
      <main>
        <header>
          <select aria-label="Igreja" value={selected?.id ?? ''} onChange={(e) => selectChurch(e.target.value)}>
            {admin && <option value="">Visão Global</option>}
            {myChurches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <span>{user.name}</span>
          <button className="ghost" onClick={logout}>Sair</button>
        </header>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/seeds" element={<Seeds />} />
          <Route path="/equipe" element={<Team />} />
          <Route path="/eventos" element={<Events />} />
          <Route path="/eventos/:id" element={<CheckIn />} />
          <Route path="/relatorios" element={<Reports />} />
          <Route path="/visitantes" element={<Visitors />} />
          {usesSquads && <Route path="/squads" element={<Squads />} />}
          <Route path="/equipe/:id" element={<MemberProfile />} />
          <Route path="/pessoas/:id" element={<Profile />} />
          {admin && <Route path="/admin/users" element={<Users />} />}
          {admin && <Route path="/admin/churches" element={<Churches />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><StoreProvider><App /></StoreProvider></BrowserRouter>)
