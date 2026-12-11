import { Link, useLocation } from 'react-router-dom'

function TodoTabs() {
  const { pathname } = useLocation()
  const tab = (to, label) => (
    <Link to={to} className={pathname.startsWith(to) ? 'btn-primary' : 'btn-secondary'}>{label}</Link>
  )
  return <div className="flex gap-2">{tab('/todo', 'Tugas')}{tab('/study', 'Belajar')}{tab('/notes', 'Catatan')}</div>
}

export default TodoTabs