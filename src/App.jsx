import { takeDestination } from './lib/signInDestination'
import AccountLink from './components/AccountLink'
import { ProjectRouteActions } from './components/ResearchProjectActions'
import { ResearchProjectsIndex, ResearchProjectDetail } from './screens/ResearchProjects'
const WordStudyPage = lazy(() => import('./screens/WordStudyPage'))
const Atlas = lazy(() => import('./screens/Atlas'))
const Characters = lazy(() => import('./screens/Characters'))
const StudyReview = lazy(() => import('./screens/StudyReview'))
const InductiveStudy = lazy(() => import('./screens/InductiveStudy'))
const StudySessions = lazy(() => import('./screens/StudySessions'))
const WhatsNew = lazy(() => import('./screens/WhatsNew'))
import { createContext, useContext, useEffect, useState, lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import Auth from './components/Auth'
import Sidebar from './components/Sidebar'
import Home from './screens/Home'
import Shelf from './screens/Shelf'
import LibraryImport from './screens/LibraryImport'
import BookDetail from './screens/BookDetail'
import LabelPrint from './screens/LabelPrint'
import LabelReview from './screens/LabelReview'
import DoctrineRules from './screens/DoctrineRules'
import AddBooks from './screens/AddBooks'
import Wishlist from './screens/Wishlist'
import WishlistAdd from './screens/WishlistAdd'
import DoctrineCheckIndex from './screens/DoctrineCheckIndex'
import DoctrineCheckReport from './screens/DoctrineCheckReport'
const NotebookHome = lazy(() => import('./screens/NotesWorkspace'))
import Entry from './screens/Entry'
import Reading from './screens/Reading'
const FreeBooks = lazy(() => import('./screens/FreeBooks'))
const ReadingLists = lazy(() => import('./screens/ReadingLists'))
const LogosLibrary = lazy(() => import('./screens/LogosLibrary'))
const LogosImport = lazy(() => import('./screens/LogosImport'))
import BibleStudy from './screens/BibleStudy'
import NotesTrash from './screens/NotesTrash'
const ReadingPlans = lazy(() => import('./screens/ReadingPlans'))
const PrayerJournal = lazy(() => import('./screens/PrayerJournal'))
import Search from './screens/Search'
import TopicIndex from './screens/TopicIndex'
const SermonIndex = lazy(() => import('./screens/SermonIndex'))
const SermonComposer = lazy(() => import('./screens/SermonComposer'))
const SermonDetail = lazy(() => import('./screens/SermonDetail'))
const PodcastIndex = lazy(() => import('./screens/PodcastIndex'))
const PodcastDetail = lazy(() => import('./screens/PodcastDetail'))
const Topics = lazy(() => import('./screens/TopicWorkspace'))
const DGroupIndex = lazy(() => import('./screens/DGroup').then(m => ({ default: m.DGroupIndex })))
const DGroupSession = lazy(() => import('./screens/DGroup').then(m => ({ default: m.DGroupSession })))
const DGroupPrint = lazy(() => import('./screens/DGroup').then(m => ({ default: m.DGroupPrint })))
const PublishingStudio = lazy(() => import('./screens/PublishingStudio').then(m => ({ default: m.PublishingStudio })))
const PublishingManuscript = lazy(() => import('./screens/PublishingStudio').then(m => ({ default: m.PublishingManuscript })))
const StudiesIndex = lazy(() => import('./screens/Studies').then(m => ({ default: m.StudiesIndex })))
const StudyReader = lazy(() => import('./screens/Studies').then(m => ({ default: m.StudyReader })))
const StudyImport = lazy(() => import('./screens/Studies').then(m => ({ default: m.StudyImport })))
const StudyNew = lazy(() => import('./screens/Studies').then(m => ({ default: m.StudyNew })))
const StudySeriesEdit = lazy(() => import('./screens/Studies').then(m => ({ default: m.StudySeriesEdit })))
import Settings from './screens/Settings'
import Privacy from './screens/Privacy'
import Terms from './screens/Terms'
import About from './screens/About'

export const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// The old Study Tools page split up: review has its own page, packets live in
// the Notes menu, reminders are gone, and the language tools are Word study.
function StudyToolsRedirect() {
  const tool = useSearchParams()[0].get('tool')
  const to = tool === 'words' || tool === 'variants' ? `/word-study?tool=${tool}` : tool === 'packets' ? '/notebook' : tool === 'reminders' ? '/' : '/review'
  return <Navigate to={to} replace />
}

function ProtectedLayout() {
  const user=useAuth()
  const { pathname } = useLocation()
  const hasPageAccount = pathname === '/' || pathname === '/shelf' || pathname === '/bible' || pathname === '/sermons' || pathname.startsWith('/checks') || (pathname.startsWith('/notebook') && !pathname.endsWith('/advanced')) || (pathname.startsWith('/topics') && pathname !== '/topics/index')
  return (
    <div className="flex flex-col md:flex-row min-h-dvh">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Sidebar user={user} />
      <main id="main-content" tabIndex={-1} className="app-main flex-1 min-w-0">
        {!hasPageAccount && <div className="bsd-account-row"><AccountLink user={user}/></div>}
        <ProjectRouteActions />
        <Suspense fallback={<p role="status">Loading workspace…</p>}><Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shelf" element={<Shelf />} />
          <Route path="/shelf/import" element={<LibraryImport />} />
          <Route path="/shelf/add" element={<AddBooks />} />
          <Route path="/shelf/wishlist" element={<Wishlist />} />
          <Route path="/shelf/wishlist/add" element={<WishlistAdd />} />
          <Route path="/shelf/lists" element={<ReadingLists />} />
          <Route path="/shelf/lists/:slug" element={<ReadingLists />} />
          <Route path="/shelf/labels" element={<LabelPrint />} />
          <Route path="/shelf/labels/review" element={<LabelReview />} />
          <Route path="/shelf/doctrine-rules" element={<DoctrineRules />} />
          <Route path="/shelf/:id" element={<BookDetail />} />
          <Route path="/logos" element={<LogosLibrary />} />
          <Route path="/logos/import" element={<LogosImport />} />
          <Route path="/checks" element={<DoctrineCheckIndex />} />
          <Route path="/checks/:id" element={<DoctrineCheckReport />} />
          <Route path="/notebook" element={<NotebookHome />} />
          <Route path="/notebook/new" element={<NotebookHome />} />
          <Route path="/notebook/trash" element={<NotesTrash />} />
          <Route path="/notebook/:id" element={<NotebookHome />} />
          <Route path="/notebook/:id/advanced" element={<Entry />} />
          <Route path="/reading" element={<Reading />} />
          <Route path="/reading/free-books" element={<FreeBooks />} />
          <Route path="/reading/:bookId" element={<Reading />} />
          <Route path="/reading-plans" element={<ReadingPlans />} />
          <Route path="/prayer" element={<PrayerJournal />} />
          <Route path="/quotations" element={<Navigate to="/notebook?type=quotation" replace />} />
          <Route path="/research-projects" element={<ResearchProjectsIndex />} />
          <Route path="/research-projects/:id" element={<ResearchProjectDetail />} />
          <Route path="/study-sessions" element={<StudySessions />} />
          <Route path="/study-sessions/inductive" element={<InductiveStudy />} />
          <Route path="/study-tools" element={<StudyToolsRedirect />} />
          <Route path="/word-study" element={<WordStudyPage />} />
          <Route path="/review" element={<StudyReview />} />
          <Route path="/bible" element={<BibleStudy />} />
          <Route path="/atlas" element={<Atlas />} />
          <Route path="/characters" element={<Characters />} />
          <Route path="/characters/:id" element={<Characters />} />
          <Route path="/search" element={<Search />} />
          <Route path="/sermons" element={<SermonIndex />} />
          <Route path="/sermons/new" element={<SermonComposer />} />
          <Route path="/sermons/:id/edit" element={<SermonComposer />} />
          <Route path="/sermons/:id" element={<SermonDetail />} />
          <Route path="/podcasts" element={<PodcastIndex />} />
          <Route path="/podcasts/:id" element={<PodcastDetail />} />
          <Route path="/dgroup" element={<DGroupIndex />} />
          <Route path="/dgroup/:id" element={<DGroupSession />} />
          <Route path="/dgroup/:id/print/:doc" element={<DGroupPrint />} />
          <Route path="/studies" element={<StudiesIndex />} />
          <Route path="/studies/studio" element={<PublishingStudio />} />
          <Route path="/studies/studio/:id" element={<PublishingManuscript />} />
          <Route path="/studies/import" element={<StudyImport />} />
          <Route path="/studies/new" element={<StudyNew />} />
          <Route path="/studies/series/:id" element={<StudySeriesEdit />} />
          <Route path="/studies/:id" element={<StudyReader />} />
          <Route path="/topics" element={<Topics />} />
          <Route path="/topics/index" element={<TopicIndex />} />
          <Route path="/topics/:topicKey" element={<Topics />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/profile" element={<Settings />} />
          <Route path="/whats-new" element={<WhatsNew />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes></Suspense>
      </main>
    </div>
  )
}

function SessionApp() {
  const navigate=useNavigate()
  const location=useLocation()
  const [user, setUser] = useState(undefined) // undefined = loading

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(()=>{
    if(!user) return
    const destination=takeDestination()
    if(location.pathname==='/' && destination!=='/') navigate(destination,{replace:true})
  },[user,navigate,location.pathname])

  if (user === undefined) {
    return (
      <div className="flex items-center justify-center min-h-dvh bg-bg">
        <span style={{ opacity: 0.5, fontSize: 14 }}>Loading…</span>
      </div>
    )
  }

  return (
    <AuthContext.Provider value={user}>
      {user ? <ProtectedLayout /> : <Auth />}
    </AuthContext.Provider>
  )
}

export default function App() {
  return <BrowserRouter><Routes><Route path="/about" element={<About />} /><Route path="/privacy" element={<Privacy />} /><Route path="/terms" element={<Terms />} /><Route path="*" element={<SessionApp />} /></Routes></BrowserRouter>
}
