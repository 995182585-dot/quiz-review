import { lazy, Suspense, useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './components/Layout'
import { PageSkeleton } from './components/PageSkeleton'
import { EmptyState } from './components/EmptyState'
import { useSettings, applyAppearance } from './hooks/useSettings'

const Home = lazy(() => import('./pages/Home'))
const SubjectDetail = lazy(() => import('./pages/SubjectDetail'))
const Practice = lazy(() => import('./pages/Practice'))
const Exam = lazy(() => import('./pages/Exam'))
const ExamResult = lazy(() => import('./pages/ExamResult'))
const WrongBook = lazy(() => import('./pages/WrongBook'))
const Favorites = lazy(() => import('./pages/Favorites'))
const Stats = lazy(() => import('./pages/Stats'))
const KeyPoints = lazy(() => import('./pages/KeyPoints'))
const Recite = lazy(() => import('./pages/Recite'))
const Search = lazy(() => import('./pages/Search'))
const Settings = lazy(() => import('./pages/Settings'))
const BankManager = lazy(() => import('./pages/BankManager'))
const QuestionEditor = lazy(() => import('./pages/QuestionEditor'))

function ScrollToTop() {
  const location = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [location.pathname])
  return null
}

export default function App() {
  const load = useSettings((state) => state.load)
  const settings = useSettings((state) => state.settings)

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    applyAppearance(settings)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = () => applyAppearance(settings)
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [settings])

  return (
    <AppLayout>
      <ScrollToTop />
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/subject/:bankId" element={<SubjectDetail />} />
          <Route path="/practice/:bankId" element={<Practice />} />
          <Route path="/exam/:bankId" element={<Exam />} />
          <Route path="/exam/:bankId/result/:examId" element={<ExamResult />} />
          <Route path="/wrong/:bankId" element={<WrongBook />} />
          <Route path="/favorites/:bankId" element={<Favorites />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/stats/:bankId" element={<Stats />} />
          <Route path="/keypoints/:bankId" element={<KeyPoints />} />
          <Route path="/recite/:bankId" element={<Recite />} />
          <Route path="/search/:bankId" element={<Search />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/manage" element={<BankManager />} />
          <Route path="/editor/:bankId" element={<QuestionEditor />} />
          <Route
            path="*"
            element={
              <EmptyState
                title="页面不存在"
                description="这个地址没有对应的页面。"
                action={
                  <Link to="/" className="btn-primary">
                    返回首页
                  </Link>
                }
              />
            }
          />
        </Routes>
      </Suspense>
    </AppLayout>
  )
}
