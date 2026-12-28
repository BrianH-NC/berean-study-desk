import AccountLink from './AccountLink'
import CommandPalette from './CommandPalette'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CalendarCheck, BookOpen, NotebookPen, Mic, LibraryBig, ShieldCheck, ScanBarcode, Search, Settings, Menu, X, PanelLeft, Heart, Sparkles, ChevronDown, Tags, BookOpenText, CalendarDays, Languages, Brain, Users, UserRound, Layers, Headphones, BookMarked, NotebookTabs, FolderOpen, Map, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { APP_VERSION, hasUnseenUpdate } from '../lib/changelog'
import { NEW_SESSION_URL } from '../lib/studySessionModel'

// Primary destinations, ordered by the day: read, write, listen, then the library and the store.
export const DESTINATIONS = [
  { to: '/', label: 'Today', icon: CalendarCheck, end: true },
  { to: '/bible', label: 'Bible', icon: BookOpen },
  { to: '/research-projects', label: 'Research Projects', icon: FolderOpen },
  { to: '/study-sessions', label: 'Study Sessions', icon: NotebookTabs },
  { to: '/atlas', label: 'Atlas & Timeline', icon: Map },
  { to: '/characters', label: 'Character Explorer', icon: UserRound },
  { to: '/notebook', label: 'Notes', icon: NotebookPen },
  { to: '/sermons', label: 'Sermons', icon: Mic },
  { to: '/shelf', label: 'Library', icon: LibraryBig },
  { to: '/checks', label: 'Doctrine Check', icon: ShieldCheck },
]
// Everything else stays reachable, one step away, until it folds into a destination.
export const MORE = [
  { to: '/studies', label: 'Studies', icon: BookMarked },
  { to: '/prayer', label: 'Prayer Journal', icon: Heart },
  { to: '/podcasts', label: 'Podcasts', icon: Headphones },
  { to: '/dgroup', label: 'D-Group', icon: Users },
  { to: '/reading-plans', label: 'Reading plans', icon: CalendarDays },
  { to: '/reading', label: 'Reading now', icon: BookOpenText },
  { to: '/logos', label: 'Logos Library', icon: Layers },
  { to: '/word-study', label: 'Word study', icon: Languages },
]
// Reached from tags and Ctrl K rather than the menu.
const PALETTE_ONLY = [
  { to: '/topics', label: 'Topics', icon: Tags },
  { to: '/review', label: 'Review & memorize', icon: Brain },
  { to: '/search', label: 'Search', icon: Search },
]
const ACCOUNT = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/whats-new', label: 'What’s New', icon: Sparkles, version: APP_VERSION },
]

function NavigationLink({ item, onClick }) {
  const Icon = item.icon
  const label = [item.label, item.count != null && `${item.count}`, item.unseen && 'new updates'].filter(Boolean).join(', ')
  return <NavLink to={item.to} end={item.end} onClick={onClick} className={`nav-item${item.unseen ? ' has-update' : ''}`} title={item.version ? `${item.label} · v${item.version}` : item.label} aria-label={label}>
    <Icon size={20} aria-hidden="true" /><span className="nav-label">{item.label}{item.count != null && <small className="nav-count">{item.count}</small>}</span>
    {item.unseen && <span className="nav-update-dot" aria-hidden="true" />}
  </NavLink>
}

export function BrandMark({ size = 28 }) {
  return <span className="brand-mark" style={{ width: size, height: size, fontSize: Math.round(size * 0.6) }} aria-hidden="true">B</span>
}

export default function Sidebar({ user }) {
  const { pathname } = useLocation()
  const [sermonCount, setSermonCount] = useState(null)
  useEffect(() => { let active = true; const refresh = () => supabase.from('sermons').select('id', { count: 'exact', head: true }).eq('user_id', user.id).then(({ count, error }) => { if (active) setSermonCount(error ? null : count) }); refresh(); window.addEventListener('sermons-changed', refresh); return () => { active = false; window.removeEventListener('sermons-changed', refresh) } }, [user.id])
  const [unseenUpdate, setUnseenUpdate] = useState(() => { try { return hasUnseenUpdate(window.localStorage, user.id) } catch { return false } })
  useEffect(() => { const seen = () => setUnseenUpdate(false); window.addEventListener('whats-new-seen', seen); return () => window.removeEventListener('whats-new-seen', seen) }, [])
  const account = ACCOUNT.map(item => item.to === '/whats-new' ? { ...item, unseen: unseenUpdate } : item)
  const destinations = DESTINATIONS.map(item => item.to === '/sermons' ? { ...item, count: sermonCount } : item)
  const checksItem = destinations.find(item => item.to === '/checks')
  const dialog = useRef(null)
  const trigger = useRef(null)
  const drawerDialog = useRef(null)
  const drawerTrigger = useRef(null)
  const captureDialog = useRef(null)
  const captureTrigger = useRef(null)
  const [railExpanded, setRailExpanded] = useState(() => { try { return JSON.parse(localStorage.getItem('bsd-navigation-expanded') || 'null') } catch { return null } })
  const expanded = railExpanded === true
  const collapsed = railExpanded === false
  const railToggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  const [menuOpen, setMenuOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [captureOpen, setCaptureOpen] = useState(false)
  const mobileMore = [...['/research-projects', '/study-sessions', '/sermons', '/shelf', '/atlas', '/characters'].map(to => destinations.find(item => item.to === to)), ...MORE]
  const moreActive = [...mobileMore, checksItem, ...ACCOUNT].filter(Boolean).some(item => pathname === item.to || pathname.startsWith(item.to + '/'))
  const moreRouteOpen = MORE.slice(3).some(item => pathname.startsWith(item.to))
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen(open => !open) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function openMenu(event) { trigger.current = event.currentTarget; dialog.current.showModal(); setMenuOpen(true) }
  function closeMenu() { dialog.current.close() }
  function restoreFocus() { setMenuOpen(false); trigger.current?.focus() }
  function openDrawer(event) { drawerTrigger.current = event.currentTarget; drawerDialog.current.showModal(); setDrawerOpen(true) }
  function closeDrawer() { drawerDialog.current.close() }
  function restoreDrawerFocus() { setDrawerOpen(false); drawerTrigger.current?.focus() }
  function openCapture(event) { captureTrigger.current = event.currentTarget; captureDialog.current.showModal(); setCaptureOpen(true) }
  function closeCapture() { captureDialog.current.close() }
  function restoreCaptureFocus() { setCaptureOpen(false); captureTrigger.current?.focus() }
  function openSearchFromOverlay(close) { close(); setPaletteOpen(true) }
  function toggleRail() {
    setRailExpanded(value => { const next = !(value ?? window.matchMedia('(min-width: 1280px)').matches); try { localStorage.setItem('bsd-navigation-expanded', JSON.stringify(next)) } catch { /* Storage can be unavailable; the rail still toggles. */ } return next })
  }

  return <>
    <aside className={`heritage-sidebar ${collapsed ? 'is-collapsed' : ''} ${expanded ? 'is-expanded' : ''}`} aria-label="Study desk sidebar">
      <Link to="/" className="sidebar-brand brand-link" aria-label="Berean Study Desk home"><BrandMark /><span className="brand-detail">Berean Study Desk</span></Link>
      <button type="button" className="sidebar-search" onClick={() => setPaletteOpen(true)} aria-label="Search everything (Ctrl K)">
        <Search size={16} aria-hidden="true" /><span className="nav-label">Search</span><kbd className="nav-label">Ctrl K</kbd>
      </button>
      <nav aria-label="Main navigation" className="sidebar-destinations">
        {destinations.map(item => <NavigationLink key={item.to} item={item} />)}
      </nav>
      <div className="sidebar-footer">
        <h2 className="nav-group-label">More</h2>
        <NavigationLink item={MORE[0]} />
        <NavigationLink item={MORE[1]} />
        <NavigationLink item={MORE[2]} />
        <details className="sidebar-more" open={moreRouteOpen || undefined}>
          <summary className="nav-item"><ChevronDown size={20} aria-hidden="true" /><span className="nav-label">Tools &amp; pages</span></summary>
          {MORE.slice(3).map(item => <NavigationLink key={item.to} item={item} />)}
        </details>
        {account.map(item => <NavigationLink key={item.to} item={item} />)}
        <button type="button" className="nav-item" title={railToggleLabel} aria-label={railToggleLabel} aria-expanded={!collapsed} onClick={toggleRail}>
          <PanelLeft size={20} aria-hidden="true" /><span className="nav-label">{railToggleLabel}</span>
        </button>
      </div>
    </aside>

    <header className="heritage-header">
      <button type="button" className="btn btn-icon heritage-drawer-toggle" aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={drawerOpen} onClick={openDrawer}>
        <Menu size={22} aria-hidden="true" />
      </button>
      <Link to="/" className="heritage-header-brand brand-link" aria-label="Berean Study Desk home"><BrandMark size={28} /><span className="heritage-header-title">Berean Study Desk</span></Link>
      <button type="button" className="btn btn-icon heritage-header-search" aria-label="Search everything" onClick={() => setPaletteOpen(true)}><Search size={20} aria-hidden="true" /></button>
      <AccountLink user={user} />
    </header>
    <nav className="heritage-bottom" aria-label="Phone navigation">
      <NavLink to="/" end><CalendarCheck size={22} aria-hidden="true" /><span>Today</span></NavLink>
      <NavLink to="/bible"><BookOpen size={22} aria-hidden="true" /><span>Bible</span></NavLink>
      <button type="button" className={`bottom-check${captureOpen ? ' active' : ''}`} aria-label="Quick capture" aria-haspopup="dialog" aria-expanded={captureOpen} onClick={openCapture}>
        <span className="bottom-check-disc"><Plus size={26} aria-hidden="true" /></span><span>Capture</span>
      </button>
      <NavLink to="/notebook"><NotebookPen size={22} aria-hidden="true" /><span>Notes</span></NavLink>
      <button type="button" className={`${moreActive ? 'is-active' : ''} has-update-slot`} aria-label={unseenUpdate ? 'More destinations, new updates' : 'More destinations'} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={openMenu}>
        <Menu size={22} aria-hidden="true" /><span>More</span>{unseenUpdate && <span className="nav-update-dot" aria-hidden="true" />}
      </button>
    </nav>

    <dialog ref={drawerDialog} className="tablet-drawer" aria-labelledby="tablet-nav-title" onClose={restoreDrawerFocus} onClick={event => { if (event.target === drawerDialog.current) closeDrawer() }}>
      <div className="tablet-drawer-head">
        <Link to="/" className="sidebar-brand brand-link" onClick={closeDrawer}><BrandMark /><span id="tablet-nav-title">Berean Study Desk</span></Link>
        <button type="button" className="btn btn-icon" aria-label="Close navigation" onClick={closeDrawer}><X size={22} /></button>
      </div>
      <button type="button" className="sidebar-search tablet-drawer-search" onClick={() => openSearchFromOverlay(closeDrawer)} aria-label="Search everything (Ctrl K)">
        <Search size={16} aria-hidden="true" /><span className="nav-label">Search</span><kbd>Ctrl K</kbd>
      </button>
      <nav aria-label="Main navigation" className="tablet-drawer-nav">
        {destinations.map(item => <NavigationLink key={item.to} item={item} onClick={closeDrawer} />)}
        <hr className="nav-sheet-rule" />
        <h2 className="nav-group-label">More</h2>
        {MORE.map(item => <NavigationLink key={item.to} item={item} onClick={closeDrawer} />)}
        <hr className="nav-sheet-rule" />
        {account.map(item => <NavigationLink key={item.to} item={item} onClick={closeDrawer} />)}
      </nav>
    </dialog>

    <dialog ref={captureDialog} className="nav-sheet quick-capture-sheet" aria-labelledby="quick-capture-title" onClose={restoreCaptureFocus} onClick={event => { if (event.target === captureDialog.current) closeCapture() }}>
      <div className="flex items-center justify-between gap-4 mb-3"><h2 id="quick-capture-title" className="text-xl mb-0">Quick capture</h2><button type="button" className="btn btn-icon" aria-label="Close quick capture" onClick={closeCapture}><X size={22} /></button></div>
      <div className="quick-capture-list">
        <Link to="/notebook/new" className="quick-capture-item" onClick={closeCapture}>
          <span className="quick-capture-icon"><NotebookPen size={20} aria-hidden="true" /></span>
          <span><strong>New note</strong><small>Write a thought, reflection, or verse note</small></span>
        </Link>
        <Link to={NEW_SESSION_URL} className="quick-capture-item" onClick={closeCapture}>
          <span className="quick-capture-icon"><NotebookTabs size={20} aria-hidden="true" /></span>
          <span><strong>New study session</strong><small>Open a passage in Bible Study</small></span>
        </Link>
        <Link to="/checks?scan=1" className="quick-capture-item" onClick={closeCapture}>
          <span className="quick-capture-icon"><ScanBarcode size={20} aria-hidden="true" /></span>
          <span><strong>Scan a book</strong><small>Run a Doctrine Check by barcode</small></span>
        </Link>
        <button type="button" className="quick-capture-item" onClick={() => openSearchFromOverlay(closeCapture)}>
          <span className="quick-capture-icon"><Search size={20} aria-hidden="true" /></span>
          <span><strong>Search everything</strong><small>Jump to a page, passage, topic, or note</small></span>
        </button>
      </div>
    </dialog>

    <dialog ref={dialog} className="nav-sheet" aria-labelledby="navigation-title" onClose={restoreFocus} onClick={event => { if (event.target === dialog.current) closeMenu() }}>
      <div className="flex items-center justify-between gap-4 mb-4"><h2 id="navigation-title" className="text-xl mb-0">More</h2><button type="button" className="btn btn-icon" aria-label="Close navigation" onClick={closeMenu}><X size={22} /></button></div>
      <nav aria-label="More destinations" className="flex flex-col gap-1">
        {checksItem && <NavigationLink item={checksItem} onClick={closeMenu} />}
        {mobileMore.map(item => <NavigationLink key={item.to} item={item} onClick={closeMenu} />)}
        <hr className="nav-sheet-rule" />
        {account.map(item => <NavigationLink key={item.to} item={item} onClick={closeMenu} />)}
      </nav>
    </dialog>
    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={[...DESTINATIONS, ...MORE, ...PALETTE_ONLY, ...ACCOUNT]} />
  </>
}
