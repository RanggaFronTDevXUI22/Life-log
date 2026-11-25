import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ToastProvider } from './components/ToastProvider'
import AuthGate from './components/AuthGate'
import MainLayout from './layouts/MainLayout'
import Today from './pages/Today'
import Calendar from './pages/Calendar'
import History from './pages/History'
import Reflections from './pages/Reflections'
import Stats from './pages/Stats'
import Templates from './pages/Templates'
import Backup from './pages/Backup'
import Dashboard from './pages/Dashboard'

function App() {
  return (
    <ToastProvider>
      <AuthGate>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/" element={<Today />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/history" element={<History />} />
              <Route path="/reflections" element={<Reflections />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/templates" element={<Templates />} />
              <Route path="/backup" element={<Backup />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthGate>
    </ToastProvider>
  )
}

export default App
