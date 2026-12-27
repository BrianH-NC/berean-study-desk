import CharacterContextButton from '../components/CharacterContextButton'
import {inductiveUrl} from '../lib/inductiveModel'
import AtlasContextButton from '../components/AtlasContextButton'
import { selectionReference } from '../lib/passageMatch'
import PassageSermons from '../components/PassageSermons'
import PlanReadingBar from '../components/PlanReadingBar'
import TextualVariants from '../components/TextualVariants'
import WordStudy, { StudyWords } from '../components/WordStudy'
import Interlinear from '../components/Interlinear'
import VerseParallel from '../components/VerseParallel'
import { DEITY_PRONOUN_TRANSLATIONS, classifyParts, loadHighlightSettings, repeatedWords, saveHighlightSettings, verseStartsSentence } from '../lib/studyHighlights'
import PassageConnections, { usePassageConnections, PassageNoteDialog } from '../components/PassageConnections'
import StudySessionBar from '../components/StudySessionBar'
import { ProjectLinkButton } from '../components/ResearchProjectActions'
import LayoutList from '../components/LayoutList'
import SessionNote from '../components/SessionNote'
import AccountLink from '../components/AccountLink'
import { restoreBibleSelection, saveBibleSelection, restoreBiblePassage, saveBiblePassage, DEFAULT_PASSAGE } from '../lib/bibleSelection'
import {preferencesFor,orderedTranslations} from '../lib/preferences'
import SermonBiblePanel from '../components/SermonStudy'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Search as SearchIcon, ChevronLeft, ChevronRight, Copy, NotebookPen, X, Loader2, BookOpen, Link2, Languages, FileText, MapPin, Clock, ChartColumn, ChevronDown, Columns3, SlidersHorizontal, Maximize2, Minimize2, Highlighter, NotebookTabs, FolderOpen, Brain } from 'lucide-react'
import {
  OT_BOOKS,
  NT_BOOKS,
  parseReference,
  fetchChapter,
  fetchChapterCount,
  searchVerses,
  formatReference,
} from '../lib/bsb'
import { CANONICAL_BOOKS } from '../lib/entries'
import HighlightPicker from '../components/HighlightPicker'
import HighlightList from '../components/HighlightList'
import { HIGHLIGHT_PALETTE, autoColorVariables, paletteColor } from '../lib/highlightPalette'
import { clearVerseHighlights, highlightVerses, loadChapterHighlights } from '../lib/verseHighlights'
import { useHighlightLabels } from '../lib/useHighlightLabels'
import { saveOwned } from '../lib/dailyStudyData'
import { localDay } from '../lib/dailyStudyModel'
import { studyPassage } from '../lib/studyPassage'
import { alreadyInDeck, passageCard } from '../lib/reviewCards'
import {
  STUDY_COMMENTARIES,
  commentariesForBook,
  pickCommentary,
  fetchCommentaryChapter,
  fetchCrossReferences,
  COMPARISON_TRANSLATIONS,
  fetchTranslationChapter,
} from '../lib/helloao'
import CrossReferences from '../components/CrossReferences'
import CommentaryCompare from '../components/CommentaryCompare'
import ExcerptNote from '../components/ExcerptNote'
import { commentaryLinkRefs } from '../components/commentaryLinkRefs'
import { commentarySourceFor } from '../lib/excerpts'
import { fetchEsvChapterVerses } from '../lib/esv'
import { BIBLEPLUS_TRANSLATIONS, fetchBibleplusChapter } from '../lib/bibleplus'

import { useAuth } from '../App'
import StudySection from '../components/StudySection'
import './BibleStudy.css'

// Every translation the reading pane and the comparison panel can show, in
// one list so both stay in sync. BSB is the app's own local copy; ESV and
// the BIBLEPLUS_TRANSLATIONS (NIV/NLT/CSB) are each licensed and fetched
// live through their own Edge Function; everything else comes from the
// Free Use Bible API.
const BSB_OPTION = { id: 'BSB', name: 'Berean Standard Bible', short: 'BSB' }
const ESV_OPTION = { id: 'ESV', name: 'English Standard Version', short: 'ESV' }
const BIBLEPLUS_IDS = new Set(BIBLEPLUS_TRANSLATIONS.map((t) => t.id))
const ALL_TRANSLATIONS = [BSB_OPTION, ESV_OPTION, ...BIBLEPLUS_TRANSLATIONS, ...COMPARISON_TRANSLATIONS]

// Normalizes every translation source to the same
// [{ number, text, paragraphStart }, ...] shape for one chapter, so the
// reading pane and comparison panel can treat them identically regardless of
// where the text actually comes from. Only the API.Bible-backed translations
// (BIBLEPLUS_IDS) carry real paragraph boundaries in their source data;
// everything else marks every verse as its own paragraph start, giving a
// one-verse-per-paragraph fallback rather than running the whole chapter
// together as one undifferentiated block.
async function fetchChapterVersesFor(translationId, bookName, chapterNum) {
  if (translationId === 'BSB') {
    const rows = await fetchChapter(bookName, chapterNum)
    return rows.map((r) => ({ number: r.verse, text: r.text, paragraphStart: true }))
  }
  if (translationId === 'ESV') {
    const verses = await fetchEsvChapterVerses(bookName, chapterNum)
    return verses.map((v) => ({ ...v, paragraphStart: true }))
  }
  if (BIBLEPLUS_IDS.has(translationId)) {
    return fetchBibleplusChapter(translationId, bookName, chapterNum)
  }
  const verses = await fetchTranslationChapter(translationId, bookName, chapterNum)
  return verses.map((v) => ({ ...v, paragraphStart: true }))
}

// Chapters already fetched this visit, so the every-translation panel can step verse to verse without refetching.
const chapterCache = new Map()
function cachedChapterVerses(translationId, bookName, chapterNum) {
  const key = `${translationId}/${bookName}/${chapterNum}`
  if (!chapterCache.has(key)) chapterCache.set(key, fetchChapterVersesFor(translationId, bookName, chapterNum).catch((e) => { chapterCache.delete(key); throw e }))
  return chapterCache.get(key)
}

const HIGHLIGHT_OPTIONS = [
  { key: 'deity', label: 'Names of God', help: 'Names and titles of God; in the BSB, NKJV and NASB also the pronouns they capitalize for Him' },
  { key: 'spirit', label: 'Holy Spirit', help: 'Spirit (capitalized) and Holy Spirit / Holy Ghost' },
  { key: 'repeat', label: 'Repeated words', help: 'Words this passage uses three or more times, leaving out common ones' },
]

function highlightTerms(text, query) {
  const words = query.trim().split(/\s+/).filter((w) => w.length > 1)
  if (words.length === 0) return text
  const pattern = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  const parts = text.split(pattern)
  return parts.map((part, i) =>
    words.some((w) => w.toLowerCase() === part.toLowerCase()) ? (
      <mark key={i} style={{ background: 'var(--color-accent-200)', color: 'inherit', borderRadius: 3 }}>
        {part}
      </mark>
    ) : (
      part
    )
  )
}

// True while the viewport matches `query`; follows resizes and rotation.
function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const change = () => setMatches(media.matches)
    change()
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [query])
  return matches
}

function BookPickerDialog({ initialBook, onPick, onClose }) {
  const [testament, setTestament] = useState(OT_BOOKS.includes(initialBook) ? 'OT' : 'NT')
  const [pickedBook, setPickedBook] = useState(null)
  const [chapterCount, setChapterCount] = useState(null)

  async function handlePickBook(b) {
    setPickedBook(b)
    setChapterCount(null)
    const count = await fetchChapterCount(b)
    setChapterCount(count)
  }

  const books = testament === 'OT' ? OT_BOOKS : NT_BOOKS

  return (
    <div className="dialog-backdrop" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div className="dialog bible-picker" role="dialog" aria-modal="true" aria-label="Choose a book and chapter" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="dialog-title">{pickedBook ? pickedBook : 'Choose a book'}</div>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={2.75} />
          </button>
        </div>

        {!pickedBook ? (
          <>
            <div className="seg self-start">
              <button
                type="button"
                className="seg-opt"
                style={testament === 'OT' ? { background: 'var(--color-accent)', color: 'var(--color-bg)' } : undefined}
                onClick={() => setTestament('OT')}
              >
                Old Testament
              </button>
              <button
                type="button"
                className="seg-opt"
                style={testament === 'NT' ? { background: 'var(--color-accent)', color: 'var(--color-bg)' } : undefined}
                onClick={() => setTestament('NT')}
              >
                New Testament
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {books.map((b) => (
                <button key={b} type="button" className="btn btn-secondary !justify-start" onClick={() => handlePickBook(b)}>
                  {b}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-ghost self-start !px-0" onClick={() => setPickedBook(null)}>
              ← Choose a different book
            </button>
            {chapterCount === null ? (
              <div className="flex items-center gap-2 text-sm" style={{ opacity: 0.7 }}>
                <Loader2 size={14} strokeWidth={2.75} className="animate-spin" /> Loading chapters…
              </div>
            ) : (
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                {Array.from({ length: chapterCount }, (_, i) => i + 1).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="btn btn-secondary !px-0 bible-picker-chapter"
                    onClick={() => onPick(pickedBook, c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default function BibleStudy() {
  const [wordStudy,setWordStudy]=useState(null)
  const readerRef = useRef(null)
  const [readerFullscreen, setReaderFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState('')
  useEffect(() => {
    const sync = () => setReaderFullscreen(Boolean(readerRef.current) && document.fullscreenElement === readerRef.current)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  async function toggleReaderFullscreen() {
    setFullscreenError('')
    try {
      if (document.fullscreenElement === readerRef.current) await document.exitFullscreen()
      else await readerRef.current.requestFullscreen()
    } catch {
      setFullscreenError('Fullscreen could not open in this browser. Try opening this page in a separate browser window.')
    }
  }
  const navigate = useNavigate()
  const user = useAuth()
  const prefs = preferencesFor(user)
  const [savedSelection] = useState(() => {
    let storage
    try { storage = window.localStorage } catch { /* Browser may block storage. */ }
    return restoreBibleSelection(storage, user.id, prefs)
  })
  const [selectionSaveError, setSelectionSaveError] = useState(false)
  const availableTranslations = orderedTranslations(ALL_TRANSLATIONS,prefs)
  const [variantRequest,setVariantRequest] = useState(null)
  const [searchParams, setSearchParams] = useSearchParams()
  // Reopen the last passage read, unless the URL names one (deep links and
  // study sessions set their own passage below).
  const [initialPassage] = useState(() => {
    if (searchParams.get('book') && searchParams.get('chapter')) return DEFAULT_PASSAGE
    let storage
    try { storage = window.localStorage } catch { /* Browser may block storage. */ }
    return restoreBiblePassage(storage, user.id, CANONICAL_BOOKS)
  })
  const sessionMode=searchParams.has('session')||searchParams.has('study')
  const sessionSaveRef=useRef(null)
  const [sessionReady,setSessionReady]=useState(!searchParams.has('session'))
  const [sessionNoteId,setSessionNoteId]=useState('')
  const [sessionSermonId,setSessionSermonId]=useState(searchParams.get('sermon')||'')
  const [viewMode, setViewMode] = useState('Read')

  const [quickRef, setQuickRef] = useState('')
  const [refError, setRefError] = useState('')
  const [book, setBook] = useState(initialPassage.book)
  const [chapter, setChapter] = useState(initialPassage.chapter)
  const [readingTranslation, setReadingTranslation] = useState(savedSelection.translation)
  const [verses, setVerses] = useState(null) // null = loading
  const [chapterCount, setChapterCount] = useState(null)
  const [selectedVerses, setSelectedVerses] = useState(() => new Set(initialPassage.selectedVerses || (initialPassage.verseRange ? Array.from({length:initialPassage.verseRange.end-initialPassage.verseRange.start+1},(_,i)=>initialPassage.verseRange.start+i) : [])))
  const [verseRange, setVerseRange] = useState(initialPassage.verseRange) // { start, end } -- restricts the reader to just these verses; null shows the whole chapter
  const connections = usePassageConnections(user.id,book,chapter,verseRange,[...selectedVerses])
  const [verseNote,setVerseNote] = useState(null)
  function openVerseNote(note){ if(note.id===sessionNoteId){document.querySelector('.session-note')?.scrollIntoView({behavior:'smooth'});return} setVerseNote(note) }
  const [pendingRange, setPendingRange] = useState(null) // a verseRange to apply once the (possibly still-loading) chapter arrives
  // Remember the passage once the restored verse range (if any) has been applied,
  // so the first render doesn't overwrite a saved range with "whole chapter".
  useEffect(() => {
    if (pendingRange) return
    let storage
    try { storage = window.localStorage } catch { return }
    saveBiblePassage(storage, user.id, { book, chapter, verseRange, selectedVerses: [...selectedVerses] })
  }, [user.id, book, chapter, verseRange, pendingRange, selectedVerses])
  const [showPicker, setShowPicker] = useState(false)
  const [copied, setCopied] = useState('')
  const [versePanel, setVersePanel] = useState(null) // { kind: 'interlinear' | 'parallel', verse }
  const [highlights, setHighlights] = useState(loadHighlightSettings)
  const [focusWord, setFocusWord] = useState('')
  function toggleHighlight(key) {
    setHighlights((h) => { const next = { ...h, [key]: !h[key] }; saveHighlightSettings(next); return next })
  }
  function setAutoColor(key, color) {
    setHighlights((h) => { const next = { ...h, colors: { ...h.colors, [key]: color } }; saveHighlightSettings(next); return next })
  }
  // Personal verse highlights for the open chapter: { verse: color }.
  const [labels, saveLabels] = useHighlightLabels()
  const [verseColors, setVerseColors] = useState({})
  const [hlPickerOpen, setHlPickerOpen] = useState(false)
  const [hlListOpen, setHlListOpen] = useState(false)
  // Keep old /bible?layouts=1 bookmarks working as a session picker.
  const [layoutsOpen, setLayoutsOpen] = useState(() => searchParams.has('layouts'))
  useEffect(() => { if (searchParams.has('layouts')) setLayoutsOpen(true) }, [searchParams])
  const sessionSwitchRef = useRef(null)
  const [hlStatus, setHlStatus] = useState('')
  const [scrollVerse, setScrollVerse] = useState(null)
  // Below 1100px the study panel is a bottom sheet over the text instead of a
  // second column, and on phones parallel translations interleave verse by verse,
  // so the page has one scroll.
  const isWide = useMediaQuery('(min-width: 1100px)')
  const isPhone = useMediaQuery('(max-width: 767px)')
  const [studyOpen, setStudyOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const studySheetOpen = studyOpen && !isWide
  const studyToggleRef = useRef(null)
  const studyCloseRef = useRef(null)
  const viewRef = useRef(null)
  useEffect(() => { if (isWide) setStudyOpen(false) }, [isWide])
  // While a sheet covers the text, only the sheet scrolls.
  const sheetOpen = studySheetOpen || (viewOpen && isPhone)
  useEffect(() => {
    if (!sheetOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [sheetOpen])
  useEffect(() => {
    if (!studySheetOpen) return
    studyCloseRef.current?.focus()
    const toggle = studyToggleRef.current
    return () => { if (toggle?.isConnected) toggle.focus() }
  }, [studySheetOpen])
  // The View menu closes on a tap outside it or Escape.
  useEffect(() => {
    if (!viewOpen) return
    const outside = (e) => { if (!viewRef.current?.contains(e.target)) setViewOpen(false) }
    const escape = (e) => { if (e.key === 'Escape') setViewOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [viewOpen])
  // After moving to another chapter, start reading at its top rather than
  // wherever the last one was scrolled to.
  function scrollReaderTop() {
    requestAnimationFrame(() => {
      const reader = readerRef.current
      if (!reader) return
      if (document.fullscreenElement === reader) { reader.scrollTop = 0; return }
      if (reader.getBoundingClientRect().top < 0) reader.scrollIntoView({ block: 'start' })
    })
  }

  const [showCommentary, setShowCommentary] = useState(searchParams.get('panel') === 'commentary')
  const [commentaryId, setCommentaryId] = useState(() => STUDY_COMMENTARIES.find(c => c.id === searchParams.get('commentary'))?.id || prefs.commentary)
  // The commentary actually shown: the chosen one, unless it doesn't cover this book (Barnes on
  // Genesis), in which case the first that does. The choice itself is kept for the next book.
  const activeCommentaryId = pickCommentary(commentaryId, book) || commentaryId
  const [commentaryData, setCommentaryData] = useState(null) // null = not loaded, false = error
  const [commentaryLoading, setCommentaryLoading] = useState(false)

  const activeCommentaryBlockRef = useRef(null)

  const [showCrossRefs, setShowCrossRefs] = useState(searchParams.get('panel') === 'refs')
  // One study panel beside the text; each tab loads only when opened.
  const [panelTab, setPanelTab] = useState(searchParams.get('panel') === 'commentary' ? 'commentary' : searchParams.get('panel') === 'refs' ? 'refs' : 'connections')
  const selectTab = tab => { setPanelTab(tab); setShowCommentary(tab === 'commentary'); setShowCrossRefs(tab === 'refs') }
  const [crossRefData, setCrossRefData] = useState(null)
  const [crossRefLoading, setCrossRefLoading] = useState(false)

  const [showCompare, setShowCompare] = useState(savedSelection.parallel)
  const [compareIds, setCompareIds] = useState(savedSelection.compare)
  useEffect(() => {
    let storage
    try { storage = window.localStorage } catch { /* Report blocked storage below. */ }
    setSelectionSaveError(!saveBibleSelection(storage, user.id, {
      translation: readingTranslation,
      compare: compareIds.filter(id => id !== readingTranslation),
      parallel: showCompare,
    }))
  }, [user.id, readingTranslation, compareIds, showCompare])
  const [compareData, setCompareData] = useState({}) // translationId -> { status: 'loading'|'ready'|'error', verses }

  const [searchQuery, setSearchQuery] = useState('')
  const [searchTestament, setSearchTestament] = useState('')
  const [searchBook, setSearchBook] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const searchDebounce = useRef(null)

  // Deep link from global Search or the Notebook reference tagger:
  // /bible?book=Romans&chapter=8&verse=28 (optionally &verseEnd=30 for a range)
  // Apply the passage named in the URL whenever it changes, so in-app links
  // (such as the reading plan's Next) move the reader as well as the bar.
  const appliedDeepLink = useRef('')
  useEffect(() => {
    const qBook = searchParams.get('book')
    const qChapter = searchParams.get('chapter')
    const qVerse = searchParams.get('verse')
    const qVerseEnd = searchParams.get('verseEnd')
    const key = [qBook, qChapter, qVerse, qVerseEnd, searchParams.get('reading')].join('|')
    if (appliedDeepLink.current === key) return
    appliedDeepLink.current = key
    if (qBook && qChapter) {
      setSelectedVerses(new Set())
      setVerseRange(null)
      setPendingRange(null)
      setBook(qBook)
      setChapter(parseInt(qChapter, 10) || 1)
      if (qVerse) {
        const start = parseInt(qVerse, 10)
        const end = qVerseEnd ? parseInt(qVerseEnd, 10) : start
        setPendingRange({ start, end })
      }
    }
  }, [searchParams])

  // Chapter counts (for the Prev/Next bounds) come from BSB's own versification
  // regardless of the active reading translation -- chapter divisions are the
  // same standard 66-book canon across all of them, so one lookup per book
  // (not per chapter, and not re-fetched on every translation switch) is enough.
  useEffect(() => {
    let cancelled = false
    fetchChapterCount(book).then((count) => {
      if (!cancelled) setChapterCount(count)
    })
    return () => {
      cancelled = true
    }
  }, [book])

  // Fetches whenever book/chapter/reading-translation changes. Only resets
  // the verse-range scope to "whole chapter" when book or chapter actually
  // changed -- switching the reading translation while a narrowed range is
  // showing (e.g. from a "John 3:16" search) should keep that same range
  // narrowed once the new translation's text loads, not snap back to the
  // whole chapter. A pending range (set by goTo, below) still re-narrows it
  // once this load finishes, in the effect after this one.
  const prevBookChapterRef = useRef({ book, chapter })
  useEffect(() => {
    let cancelled = false
    const navigated = prevBookChapterRef.current.book !== book || prevBookChapterRef.current.chapter !== chapter
    prevBookChapterRef.current = { book, chapter }
    setVerses(null)
    if (navigated) {
      setSelectedVerses(new Set())
      setVerseRange(null)
    }
    setRefError('')
    fetchChapterVersesFor(readingTranslation, book, chapter)
      .then((rows) => {
        if (cancelled) return
        setVerses(rows)
      })
      .catch((err) => {
        if (cancelled) return
        setVerses([])
        setRefError('Could not load that chapter — ' + err.message)
      })
    return () => {
      cancelled = true
    }
  }, [book, chapter, readingTranslation])

  // Applies a pending verse-range request as soon as the chapter it targets
  // has actually loaded. Separate from the fetch effect above so that
  // re-requesting a specific verse *within the same chapter* still narrows
  // the view even though book/chapter themselves didn't change (and so
  // wouldn't have re-triggered that effect).
  useEffect(() => {
    if (!pendingRange || verses === null) return
    const set = new Set()
    for (const verse of verses) if (verse.number >= pendingRange.start && verse.number <= pendingRange.end) set.add(verse.number)
    setSelectedVerses(set)
    setVerseRange(pendingRange)
    setPendingRange(null)
  }, [pendingRange, verses])

  // Commentary and cross references are third-party live calls (bible.helloao.org),
  // only made when the user actually opens that panel -- not on every chapter load.
  useEffect(() => {
    if (!showCommentary) return
    let cancelled = false
    setCommentaryData(null)
    setCommentaryLoading(true)
    fetchCommentaryChapter(activeCommentaryId, book, chapter)
      .then((data) => {
        if (!cancelled) setCommentaryData(data)
      })
      .catch(() => {
        if (!cancelled) setCommentaryData(false)
      })
      .finally(() => {
        if (!cancelled) setCommentaryLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [showCommentary, activeCommentaryId, book, chapter])

  useEffect(() => {
    if (!showCrossRefs) return
    let cancelled = false
    setCrossRefData(null)
    setCrossRefLoading(true)
    fetchCrossReferences(book, chapter)
      .then((data) => {
        if (!cancelled) setCrossRefData(data)
      })
      .catch(() => {
        if (!cancelled) setCrossRefData(false)
      })
      .finally(() => {
        if (!cancelled) setCrossRefLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [showCrossRefs, book, chapter])

  // The reading pane already shows `readingTranslation` as the anchor text --
  // drop it from the comparison list if the user switches the reader to a
  // translation that's also toggled on there, so it doesn't sit active with
  // nothing rendered for it.
  useEffect(() => {
    setCompareIds((prev) => prev.filter((id) => id !== readingTranslation))
  }, [readingTranslation])

  // Fetches every selected comparison translation for the current chapter --
  // re-runs whenever the chapter, reading translation, or the toggled set
  // changes. Uses the same normalized fetch as the reading pane, so BSB/ESV/
  // Free Use Bible API translations are all handled uniformly here.
  useEffect(() => {
    const ids = compareIds.filter((id) => id !== readingTranslation)
    if (!showCompare || ids.length === 0) return
    let cancelled = false
    setCompareData((prev) => {
      const next = { ...prev }
      ids.forEach((id) => {
        next[id] = { status: 'loading', verses: null }
      })
      return next
    })
    ids.forEach((id) => {
      fetchChapterVersesFor(id, book, chapter)
        .then((verses) => {
          if (cancelled) return
          setCompareData((prev) => ({ ...prev, [id]: { status: 'ready', verses } }))
        })
        .catch((err) => {
          if (cancelled) return
          setCompareData((prev) => ({ ...prev, [id]: { status: 'error', verses: null, message: err.message } }))
        })
    })
    return () => {
      cancelled = true
    }
  }, [showCompare, compareIds, book, chapter, readingTranslation])

  useEffect(() => {
    if (viewMode !== 'Search') return
    if (!searchQuery.trim()) {
      setSearchResults(null)
      return
    }
    clearTimeout(searchDebounce.current)
    searchDebounce.current = setTimeout(async () => {
      setSearching(true)
      try {
        const results = await searchVerses({ query: searchQuery, testament: searchTestament || undefined, bookName: searchBook || undefined })
        setSearchResults(results)
      } catch (err) {
        setRefError(err.message)
        setSearchResults([])
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => clearTimeout(searchDebounce.current)
  }, [searchQuery, searchTestament, searchBook, viewMode])

  // verseStart/verseEnd are optional -- omit both for a plain chapter browse
  // (picker, cross-reference chapter jumps without a verse), which shows
  // the whole chapter.
  function goTo(bookName, chapterNum, verseStart, verseEnd) {
    setSelectedVerses(new Set())
    setBook(bookName)
    setChapter(chapterNum)
    if (verseStart) {
      setPendingRange({ start: verseStart, end: verseEnd || verseStart })
    } else {
      // Explicit "no verse requested" -- clear any stale scope immediately
      // rather than waiting on the fetch effect, since it won't re-fire at
      // all if the book/chapter happen to already match.
      setPendingRange(null)
      setVerseRange(null)
    }
    setViewMode('Read')
    setShowPicker(false)
    setStudyOpen(false)
    scrollReaderTop()
  }

  function stepChapter(delta) {
    setSelectedVerses(new Set())
    setPendingRange(null)
    setVerseRange(null)
    setChapter((c) => {
      const next = c + delta
      if (next < 1) return c
      if (chapterCount && next > chapterCount) return c
      return next
    })
    scrollReaderTop()
  }

  function openStudy(tab) {
    if (tab) selectTab(tab)
    setStudyOpen(true)
  }

  function handleQuickRef(e) {
    e.preventDefault()
    const parsed = parseReference(quickRef)
    if (!parsed) {
      setSearchQuery(quickRef)
      setViewMode('Search')
      setRefError('')
      return
    }
    setRefError('')
    goTo(parsed.book, parsed.chapter, parsed.verseStart, parsed.verseEnd)
  }

  useEffect(() => {
    let active = true
    setVerseColors({}); setHlPickerOpen(false)
    loadChapterHighlights(book, chapter).then(colors => { if (active) setVerseColors(colors) }).catch(() => { if (active) setHlStatus('Your highlights could not be loaded for this chapter.') })
    return () => { active = false }
  }, [book, chapter])
  useEffect(() => {
    if (!scrollVerse || scrollVerse.book !== book || scrollVerse.chapter !== chapter || !verses?.length) return
    readerRef.current?.querySelector(`[data-verse="${scrollVerse.verse}"]`)?.scrollIntoView({ block: 'center' })
    setScrollVerse(null)
  }, [scrollVerse, book, chapter, verses])

  async function applyVerseHighlight(color) {
    const chosen = [...selectedVerses]
    const before = verseColors
    setVerseColors(c => { const next = { ...c }; for (const v of chosen) { if (color) next[v] = color; else delete next[v] } return next })
    setHlPickerOpen(false)
    try {
      if (color) await highlightVerses(user.id, book, chapter, chosen, color)
      else await clearVerseHighlights(book, chapter, chosen)
      setHlStatus(color ? `Highlighted ${selectionRef} as ${labels[color]}.` : `Removed the highlight from ${selectionRef}.`)
      setSelectedVerses(new Set())
    } catch (err) {
      setVerseColors(before)
      setHlStatus(`Could not save the highlight. ${err.message || ''}`.trim())
    }
  }

  function toggleVerse(v) {
    setSelectedVerses((prev) => {
      const next = new Set(prev)
      if (next.has(v)) next.delete(v)
      else next.add(v)
      return next
    })
  }

  const displayedVerses = useMemo(() => {
    if (!verses || !verseRange) return verses
    return verses.filter((v) => v.number >= verseRange.start && v.number <= verseRange.end)
  }, [verses, verseRange])

  const selectedSorted = useMemo(() => [...selectedVerses].sort((a, b) => a - b), [selectedVerses])
  // The verses the commentary comparison is about: the selection, or else the first verse on screen.
  const [showCommentaryCompare, setShowCommentaryCompare] = useState(false)
  // Where saved excerpts can go: the study session's open note (written through its own editor) or any note.
  const noteTarget = { userId: user.id, sessionRef: sessionMode ? sessionSaveRef : null, sessionNoteId: sessionMode ? sessionNoteId : '' }
  const compareVerses = selectedSorted.length ? selectedSorted : (displayedVerses?.[0] ? [displayedVerses[0].number] : [])

  // Scrolls the highlighted commentary block into view -- without this, opening
  // commentary on a chapter with many verse-blocks (e.g. Adam Clarke, which runs
  // nearly one block per verse) leaves the reader to hunt for the right section.
  useEffect(() => {
    if (showCommentary && commentaryData) {
      activeCommentaryBlockRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [showCommentary, commentaryData, selectedSorted])

  const selectionRef = selectionReference(book, chapter, selectedSorted)
  const selectionText = useMemo(
    () => (verses || []).filter((v) => selectedVerses.has(v.number)).map((v) => v.text).join(' '),
    [verses, selectedVerses]
  )

  function copy(label, text) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(label)
      setTimeout(() => setCopied(''), 1500)
    })
  }

  function handleCreateEntry() {
    navigate('/notebook/new', { state: { sermon_id:searchParams.get('sermon'), ref: selectionRef, body: `"${selectionText}"` } })
  }

  const readingMeta = ALL_TRANSLATIONS.find((t) => t.id === readingTranslation) || BSB_OPTION
  const passageRef = formatReference(book, chapter, verseRange?.start, verseRange?.end)
  const connectedRef = selectionRef || passageRef
  // Add the selected verses to the Review & memorize deck (cards use BSB wording).
  const [memorizing, setMemorizing] = useState(false)
  async function memorizeSelection() {
    const ref = selectionRef
    setMemorizing(true); setHlStatus('')
    try { await saveOwned('study_review_cards', user.id, null, passageCard(await studyPassage(ref), localDay())); setHlStatus(`Added ${ref} to your review deck.`) }
    catch (err) { setHlStatus(alreadyInDeck(err) ? `${ref} is already in your review deck.` : `Could not add ${ref} to review. ${err.message}`) }
    finally { setMemorizing(false) }
  }
  const draftNote = (analysis = false) => navigate('/notebook/new', {state:{sermon_id:searchParams.get('sermon'),ref:selectionRef || passageRef, body:analysis ? 'Observations\n\nThemes and repeated words:\n\nPeople and places:\n\nWhat does this reveal about God?\n\nApplication:\n' : selectionText ? `“${selectionText}”` : ''}})
  const columns = [{id:readingTranslation, meta:readingMeta, entry:{status:verses === null?'loading':'ready', verses:displayedVerses, copyright:verses?.copyright}}, ...(showCompare ? compareIds.filter(id=>id!==readingTranslation).map(id=>({id,meta:ALL_TRANSLATIONS.find(t=>t.id===id),entry:compareData[id]})) : [])]
  const sessionState={book,chapter,verseRange,translation:readingTranslation,compare:compareIds,parallel:showCompare,commentaryId,showCommentary,showCrossRefs,sermonId:sessionSermonId,noteId:sessionNoteId}
  // Start from the live URL: closing the dialog and opening a session land before
  // the next render, and the router's own params would still be the old ones.
  const updateParams=(change,options)=>{const p=new URLSearchParams(window.location.search);change(p);setSearchParams(p,options)}
  function startSession(){
    setSessionNoteId(''); setSessionSermonId(searchParams.get('sermon') || '')
    updateParams(p=>{p.delete('layouts');p.delete('session');p.delete('project');p.set('study','new')})
  }
  async function openSession(row){
    if (searchParams.get('session') === row.id) { closeLayouts(); return true }
    if (sessionSwitchRef.current && !(await sessionSwitchRef.current())) return false
    updateParams(p=>{
      for (const key of ['layouts','study','book','chapter','verse','verseEnd','reading','plan','day','sermon','project']) p.delete(key)
      p.set('session',row.id)
    })
    setLayoutsOpen(false)
    return true
  }
  function closeLayouts(){setLayoutsOpen(false);if(new URLSearchParams(window.location.search).has('layouts'))updateParams(p=>p.delete('layouts'),{replace:true})}
  function restoreSession(state){
    const validBook=CANONICAL_BOOKS.includes(state.book)?state.book:'John'
    goTo(validBook,Math.max(1,Number(state.chapter)||1),state.verseRange?.start,state.verseRange?.end)
    setReadingTranslation(ALL_TRANSLATIONS.some(t=>t.id===state.translation)?state.translation:'BSB')
    setCompareIds((state.compare||[]).filter(id=>ALL_TRANSLATIONS.some(t=>t.id===id)))
    setShowCompare(Boolean(state.parallel));setShowCommentary(Boolean(state.showCommentary));setShowCrossRefs(Boolean(state.showCrossRefs));setPanelTab(state.showCommentary?'commentary':state.showCrossRefs?'refs':'connections')
    setCommentaryId(STUDY_COMMENTARIES.some(c=>c.id===state.commentaryId)?state.commentaryId:prefs.commentary)
    setSessionNoteId(state.noteId||'');setSessionSermonId(state.sermonId||'')
  }
  const repeated = useMemo(() => repeatedWords(displayedVerses), [displayedVerses])
  const repeatedSet = useMemo(() => (highlights.repeat ? new Set(focusWord ? [focusWord] : repeated.map((r) => r.word)) : null), [highlights.repeat, repeated, focusWord])
  const anyHighlight = highlights.deity || highlights.spirit || highlights.repeat
  const loadPanelChapter = useCallback((id) => cachedChapterVerses(id, book, chapter), [book, chapter])
  function openVersePanel(kind) {
    const v = displayedVerses?.find((x) => selectedVerses.has(x.number)) || displayedVerses?.[0]
    if (!v) return
    setWordStudy(null); setVariantRequest(null)
    setVersePanel({ kind, verse: v.number })
  }
  useEffect(() => { setVersePanel(null); setFocusWord('') }, [book, chapter])
  function openWordStudy(v,translation,word='',index=-1) {
    setVariantRequest(null);setVersePanel(null)
    setWordStudy({book,bookNumber:CANONICAL_BOOKS.indexOf(book)+1,chapter,verse:v.number,text:v.text,translation,word,index})
  }
  const inRange = v => !verseRange || (v.number>=verseRange.start && v.number<=verseRange.end)
  function kindsFor(rows, v, translation) {
    if(!anyHighlight)return undefined
    const i=rows.indexOf(v)
    return classifyParts(v.text,{deity:highlights.deity,spirit:highlights.spirit,pronouns:highlights.deity&&DEITY_PRONOUN_TRANSLATIONS.has(translation),repeated:repeatedSet,startsSentence:verseStartsSentence(rows[i-1]?.text)})
  }
  // One verse: in the reading translation (`anchor`) it can be selected; in any translation a word opens Word Study.
  function verseSpan(v, rows, anchor, translation) {
    const hl = verseColors[v.number]
    return <span key={v.number}><span data-verse={anchor?v.number:undefined} className={[anchor&&selectedVerses.has(v.number)?'is-selected':'',hl?`verse-hl verse-hl-${hl}`:''].filter(Boolean).join(' ')||undefined} title={hl?labels[hl]:undefined} role={anchor?'button':undefined} tabIndex={anchor?0:undefined} aria-pressed={anchor?selectedVerses.has(v.number):undefined} aria-label={anchor?`Select verse ${v.number}${hl?`, highlighted ${labels[hl]}`:''}: ${v.text}`:undefined} onClick={anchor?()=>toggleVerse(v.number):undefined} onContextMenu={e=>{e.preventDefault();openWordStudy(v,translation)}} onKeyDown={anchor?e=>{if(e.key==='F10'&&e.shiftKey){e.preventDefault();openWordStudy(v,translation);return}if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleVerse(v.number)}}:undefined}><sup>{v.number}</sup><StudyWords text={v.text} kinds={kindsFor(rows,v,translation)} onStudy={(word,index)=>openWordStudy(v,translation,word,index)}/>{' '}</span>{anchor && connections.notesAtVerse(v.number).map(note=><button className="verse-note-indicator" key={note.id} title={note.title||'Verse note'} aria-label={`Read or edit note on verse ${v.number}: ${note.title||'Untitled'}`} onClick={()=>openVerseNote(note)}><NotebookPen size={12}/></button>)}</span>
  }
  function renderVerses(rows, anchor, translation) {
    return <div className="bible-verse-text">{(rows || []).filter(inRange).map(v=>verseSpan(v,rows,anchor,translation))}</div>
  }
  // Phones: each verse in every chosen translation, one under another, so
  // comparing never needs a sideways scroll.
  function renderInterleaved() {
    const [anchor, ...others] = columns
    const anchorRows = anchor.entry.verses || []
    const ready = others.map(c => ({ ...c, rows: c.entry?.status === 'ready' ? (c.entry.verses || []) : [] }))
    return <div className="bible-interleaved">
      {others.filter(c => c.entry?.status !== 'ready').map(c => c.entry?.status === 'error'
        ? <p key={c.id} role="alert" className="bible-interleaved-status">Could not load {c.meta?.short}. {c.entry.message}</p>
        : <p key={c.id} role="status" className="bible-interleaved-status">Loading {c.meta?.short}…</p>)}
      {anchorRows.filter(inRange).map(v => <div className="bible-interleaved-verse" key={v.number}>
        <div className="bible-interleaved-row is-anchor"><span className="bible-interleaved-label">{anchor.meta?.short}</span><div className="bible-verse-text">{verseSpan(v, anchorRows, true, anchor.id)}</div></div>
        {ready.map(c => { const cv = c.rows.find(x => x.number === v.number); return cv ? <div className="bible-interleaved-row" key={c.id}><span className="bible-interleaved-label">{c.meta?.short}</span><div className="bible-verse-text">{verseSpan(cv, c.rows, false, c.id)}</div></div> : null })}
      </div>)}
      {anchor.entry.copyright && <small className="bible-attribution">{anchor.meta?.short}: {anchor.entry.copyright}</small>}
      {ready.filter(c => c.rows.copyright).map(c => <small key={c.id} className="bible-attribution">{c.meta?.short}: {c.rows.copyright}</small>)}
    </div>
  }
  return <div className="page bible-desk" style={{'--reading-size':prefs.fontSize+'px','--reading-line':prefs.lineHeight,...autoColorVariables(highlights.colors)}}>
    <div className="bible-topbar">
      <form className="bible-lookup" onSubmit={handleQuickRef} role="search">
        <SearchIcon size={19}/><input aria-label="Passage or Bible search" value={quickRef} onChange={e=>setQuickRef(e.target.value)} placeholder="Go to a passage (John 3:16) or search…"/>
        <button className="btn btn-primary">Go</button>
      </form>
      <AccountLink user={user}/>
    </div>
    <header className="bible-title bible-session-heading"><h1>Bible</h1><div className="bible-session-actions" aria-label="Study sessions">
      {!sessionMode && <button type="button" className="btn btn-primary" onClick={startSession}><NotebookTabs size={18} aria-hidden="true"/>Start study session</button>}
      <a className="btn btn-secondary" href={inductiveUrl({session:searchParams.get("session"),ref:connectedRef})} target="_blank" rel="noopener noreferrer"><NotebookTabs size={18}/>Inductive study</a>
      <button type="button" className="btn btn-secondary" onClick={()=>setLayoutsOpen(true)}><FolderOpen size={18} aria-hidden="true"/>Open session</button>
    </div></header>
    {sessionMode?<StudySessionBar state={sessionState} onRestore={restoreSession} onReady={setSessionReady} onNote={setSessionNoteId} onSermon={setSessionSermonId} saveRef={sessionSaveRef} switchRef={sessionSwitchRef}/>:null}
    {layoutsOpen && <LayoutList userId={user.id} onClose={closeLayouts} onOpen={openSession}/>}
    {refError && <p role="alert">{refError}</p>}
    {sessionMode&&!sessionReady?<p role="status">Select a saved session or retry opening it above.</p>:viewMode === 'Read' ? <div className={`bible-grid ${sessionMode?'is-session':searchParams.get('sermon')?'is-sermon':'is-desk'} ${columns.length>1?'':'is-single'}`}>
      {showCommentaryCompare && compareVerses.length > 0 && <CommentaryCompare book={book} chapter={chapter} verses={compareVerses} defaulted={!selectedSorted.length} noteTarget={noteTarget} onGoTo={(...target) => { setShowCommentaryCompare(false); goTo(...target) }} onClose={() => setShowCommentaryCompare(false)} />}
      <section className="bible-reading" aria-label="Passage reader" ref={readerRef}>
        {variantRequest&&<TextualVariants key={`${variantRequest.book}/${variantRequest.chapter}/${variantRequest.verse}`} request={variantRequest} onClose={()=>setVariantRequest(null)}/>}
        {wordStudy&&<WordStudy request={wordStudy} onClose={()=>setWordStudy(null)}/>}
        {versePanel?.kind==='interlinear'&&<Interlinear book={book} bookNumber={CANONICAL_BOOKS.indexOf(book)+1} chapter={chapter} verse={versePanel.verse} verses={displayedVerses} translation={readingMeta.short} onVerse={n=>setVersePanel(p=>({...p,verse:n}))} onClose={()=>setVersePanel(null)}/>}
        {versePanel?.kind==='parallel'&&<VerseParallel book={book} chapter={chapter} verse={versePanel.verse} verseNumbers={(displayedVerses||[]).map(v=>v.number)} translations={availableTranslations} loadChapter={loadPanelChapter} highlights={anyHighlight?{deity:highlights.deity,spirit:highlights.spirit}:null} onVerse={n=>setVersePanel(p=>({...p,verse:n}))} onClose={()=>setVersePanel(null)}/>}
        <div className="bible-readbar" role="toolbar" aria-label="Passage">
          <button type="button" className="btn btn-icon btn-ghost" onClick={()=>stepChapter(-1)} disabled={chapter<=1} aria-label="Previous chapter"><ChevronLeft size={20}/></button>
          <button type="button" className="btn btn-ghost bible-readbar-ref" onClick={()=>setShowPicker(true)} aria-label={`${passageRef}. Choose a book and chapter`}><span>{passageRef}</span><ChevronDown size={14} aria-hidden="true"/></button>
          <button type="button" className="btn btn-icon btn-ghost" onClick={()=>stepChapter(1)} disabled={chapterCount!=null && chapter>=chapterCount} aria-label="Next chapter"><ChevronRight size={20}/></button>
          <select className="bible-readbar-translation" aria-label="Reading translation" title={readingMeta.name} value={readingTranslation} onChange={e=>setReadingTranslation(e.target.value)}>{availableTranslations.map(t=><option key={t.id} value={t.id}>{t.short}</option>)}</select>
          <span className="bible-readbar-spacer"/>
          <div className="bible-view" ref={viewRef}>
            <button type="button" className={`btn btn-ghost bible-view-toggle ${showCompare||anyHighlight?'is-active':''}`} aria-expanded={viewOpen} aria-controls="bible-view-panel" onClick={()=>setViewOpen(o=>!o)} aria-label="View options: parallel translations, highlights, interlinear"><SlidersHorizontal size={18} aria-hidden="true"/><span className="bible-readbar-label">View</span></button>
            {viewOpen && <>
              {isPhone && <div className="bible-sheet-backdrop" aria-hidden="true" onClick={()=>setViewOpen(false)}/>}
              <div className="bible-view-panel" id="bible-view-panel" role="group" aria-label="View options">
                <div className="bible-view-head"><strong>View</strong><button type="button" className="btn btn-icon btn-ghost" onClick={()=>setViewOpen(false)} aria-label="Close view options"><X size={18}/></button></div>
                <section>
                  <label className="bible-view-switch"><input type="checkbox" checked={showCompare} onChange={e=>setShowCompare(e.target.checked)}/>Parallel translations{showCompare&&columns.length>1?` (${columns.length - 1})`:''}</label>
                  <div className="bible-view-checks">{availableTranslations.filter(t=>t.id!==readingTranslation).map(t=><label key={t.id} title={t.name}><input type="checkbox" checked={compareIds.includes(t.id)} onChange={()=>{if(!compareIds.includes(t.id))setShowCompare(true);setCompareIds(ids=>ids.includes(t.id)?ids.filter(id=>id!==t.id):[...ids,t.id])}}/>{t.short}</label>)}</div>
                </section>
                <section>
                  <h3>Highlights</h3>
                  <div className="bible-view-checks is-list">{HIGHLIGHT_OPTIONS.map(o=><div className="bible-view-hl-row" key={o.key}><label title={o.help}><input type="checkbox" checked={highlights[o.key]} onChange={()=>toggleHighlight(o.key)}/><span className={`study-hl study-hl-${o.key}`}>{o.label}</span></label><select aria-label={`${o.label} color`} value={highlights.colors[o.key]} onChange={e=>setAutoColor(o.key,e.target.value)}>{HIGHLIGHT_PALETTE.map(c=><option key={c.key} value={c.key}>{c.name}</option>)}</select></div>)}</div>
                  <p className="bible-muted">Worked out from the wording of each translation, so treat them as a reading aid.</p>
                  <button type="button" className="btn btn-secondary" onClick={()=>{setViewOpen(false);setHlListOpen(true)}}><Highlighter size={16} aria-hidden="true"/>My highlights</button>
                </section>
                <section className="bible-view-actions">
                  <button type="button" className="btn btn-secondary" aria-pressed={versePanel?.kind==='interlinear'} disabled={!displayedVerses?.length} onClick={()=>{setViewOpen(false);versePanel?.kind==='interlinear'?setVersePanel(null):openVersePanel('interlinear')}}><Languages size={16} aria-hidden="true"/>Interlinear</button>
                  {document.fullscreenEnabled && <button type="button" className="btn btn-secondary" aria-pressed={readerFullscreen} onClick={()=>{setViewOpen(false);toggleReaderFullscreen()}}>{readerFullscreen?<Minimize2 size={16} aria-hidden="true"/>:<Maximize2 size={16} aria-hidden="true"/>}{readerFullscreen ? 'Exit fullscreen' : 'Fullscreen'}</button>}
                </section>
              </div>
            </>}
          </div>
          {!isPhone && <button type="button" ref={studyToggleRef} className="btn btn-primary bible-study-toggle" aria-expanded={studySheetOpen} aria-controls="bible-study-panel" onClick={()=>openStudy()}><BookOpen size={17} aria-hidden="true"/>Study</button>}
        </div>
        {fullscreenError && <p role="alert">{fullscreenError}</p>}
        {searchParams.get('plan')&&<PlanReadingBar planId={searchParams.get('plan')} dayIndex={Number(searchParams.get('day'))} readingIndex={Number(searchParams.get('reading'))}/>}
        <div className="card bible-reader-card">
          <div className="bible-reader-heading"><h2>{passageRef}</h2><div>{!selectedSorted.length&&<ProjectLinkButton kind="passage" resourceKey={passageRef} className="btn btn-ghost" label="Add to project"/>}<button className="btn btn-icon" onClick={()=>copy('passage',`${passageRef} (${readingMeta.short})\n${(displayedVerses||[]).map(v=>`${v.number} ${v.text}`).join('\n')}`)} aria-label="Copy passage"><Copy size={17}/></button><button className="btn btn-icon" onClick={()=>draftNote()} aria-label="Create study note"><NotebookPen size={17}/></button></div></div>
          {selectionSaveError && <p role="status">Your browser could not save these translation choices. Allow site storage to remember them next time.</p>}
          {highlights.repeat && <div className="study-hl-legend" role="group" aria-label="Repeated words in this passage">{repeated.length?<><span>Repeated words:</span>{repeated.map(r=><button key={r.word} className="study-hl study-hl-repeat" aria-pressed={focusWord===r.word} onClick={()=>setFocusWord(w=>w===r.word?'':r.word)}>{r.word} <small>×{r.count}</small></button>)}{focusWord&&<button className="btn btn-ghost" onClick={()=>setFocusWord('')}>Show all</button>}</>:<span>No word is used three or more times in this passage.</span>}</div>}
          {showCompare && isPhone && columns.length > 1 && verses !== null && displayedVerses?.length
            ? <div className="bible-parallel is-interleaved" role="region" aria-label="Bible translation text">{renderInterleaved()}</div>
            : <div className={`bible-parallel ${columns.length>1?'':'is-single'}`} style={{'--bible-columns':columns.length}} role="region" aria-label="Bible translation text">
            {columns.map(({id,meta,entry},index)=><article className="bible-translation" key={id}><h3>{meta?.short}</h3>{!entry || entry.status==='loading'?<p role="status">Loading {meta?.short}…</p>:entry.status==='error'?<p role="alert">Could not load {meta?.short}. {entry.message}</p>:entry.verses?.length?renderVerses(entry.verses,index===0,id):<p>No text is available for this passage.</p>}{(entry?.copyright||entry?.verses?.copyright)&&<small className="bible-attribution">{entry.copyright||entry.verses.copyright}</small>}</article>)}
          </div>}
          <nav className="bible-chapter-end" aria-label="Chapter">
            {chapter>1 ? <button type="button" className="btn btn-secondary" onClick={()=>stepChapter(-1)}><ChevronLeft size={18} aria-hidden="true"/>{book} {chapter-1}</button> : <span/>}
            {verseRange && <button type="button" className="btn btn-ghost bible-whole-chapter" onClick={()=>setVerseRange(null)}>Show whole chapter</button>}
            {(chapterCount==null || chapter<chapterCount) ? <button type="button" className="btn btn-secondary" onClick={()=>stepChapter(1)}>{book} {chapter+1}<ChevronRight size={18} aria-hidden="true"/></button> : <span/>}
          </nav>
          <p className="bible-reader-footer">Tap verses in {readingMeta.short} to study, copy or save them. Right-click or press and hold a word for its Greek or Hebrew.</p>
          {selectedSorted.length>0 && <div className="bible-selection" role="toolbar" aria-label={`Actions for ${selectionRef}`}>{hlPickerOpen&&<div className="bible-hl-popover"><HighlightPicker labels={labels} current={selectedSorted.every(n=>verseColors[n]&&verseColors[n]===verseColors[selectedSorted[0]])?verseColors[selectedSorted[0]]:null} canRemove={selectedSorted.some(n=>verseColors[n])} onPick={applyVerseHighlight} onRemove={()=>applyVerseHighlight(null)} onSaveLabels={saveLabels} onClose={()=>setHlPickerOpen(false)} onShowAll={()=>{setHlPickerOpen(false);setHlListOpen(true)}}/></div>}<strong>{selectionRef}</strong><button className="btn btn-ghost" onClick={handleCreateEntry} aria-label="New note"><NotebookPen size={18} aria-hidden="true"/><span>Note</span></button><button className="btn btn-ghost" onClick={()=>openStudy('connections')} aria-label="Passage connections"><BookOpen size={18} aria-hidden="true"/><span>Study</span></button><button className="btn btn-ghost" aria-label="Highlight" aria-expanded={hlPickerOpen} onClick={()=>setHlPickerOpen(o=>!o)}><Highlighter size={18} aria-hidden="true"/><span>Highlight</span></button><button className="btn btn-ghost" aria-label="Memorize" disabled={memorizing || selectionRef.includes(';')} title={selectionRef.includes(';')?'Select a contiguous verse range to memorize':undefined} onClick={memorizeSelection}><Brain size={18} aria-hidden="true"/><span>Memorize</span></button><button className="btn btn-ghost" aria-label="Word study" onClick={()=>{const v=displayedVerses?.find(v=>selectedVerses.has(v.number));if(v)openWordStudy(v,readingTranslation)}}><Languages size={18} aria-hidden="true"/><span>Word study</span></button><button className="btn btn-ghost" aria-label="Cross references" onClick={()=>openStudy('refs')}><Link2 size={18} aria-hidden="true"/><span>Cross-refs</span></button><ProjectLinkButton kind="passage" resourceKey={selectionRef} className="btn btn-ghost"/><button className="btn btn-ghost" aria-label="Copy" onClick={()=>copy('text',`${selectionText}\n${selectionRef} (${readingMeta.short})`)}><Copy size={18} aria-hidden="true"/><span>Copy</span></button><button className="btn btn-ghost" aria-label="Clear selection" onClick={()=>setSelectedVerses(new Set())}><X size={18} aria-hidden="true"/></button></div>}
          {isPhone && selectedSorted.length===0 && <button type="button" ref={studyToggleRef} className="btn btn-primary bible-study-toggle bible-study-fab" aria-expanded={studySheetOpen} aria-controls="bible-study-panel" onClick={()=>openStudy()}><BookOpen size={18} aria-hidden="true"/>Study</button>}
          {copied && <p role="status">Copied!</p>}
          <p className="bible-hl-status" role="status">{hlStatus}</p>
          {hlListOpen && <HighlightList labels={labels} bookOrder={CANONICAL_BOOKS} onClose={()=>setHlListOpen(false)} onOpen={r=>{goTo(r.book,r.chapter);setScrollVerse({book:r.book,chapter:r.chapter,verse:r.start})}}/>}
          <small className="bible-attribution">BSB is public domain. ESV® via Crossway; NIV/NLT/CSB/NKJV/MSG/AMP/CEV/NASB 2020 via API.Bible; other translations via Free Use Bible API.</small>
        </div>
      </section>
      {studySheetOpen && <div className="bible-sheet-backdrop is-study" aria-hidden="true" onClick={()=>setStudyOpen(false)}/>}
      <aside id="bible-study-panel" className={`bible-tools-column bible-study-panel ${studySheetOpen?'is-open':''}`} aria-label="Study panel" role={isWide?undefined:'dialog'} aria-modal={studySheetOpen||undefined} onKeyDown={e=>{if(e.key==='Escape'&&studySheetOpen){e.stopPropagation();setStudyOpen(false)}}}>
        <div className="study-sheet-head"><strong>Study <span>{selectionRef || passageRef}</span></strong><button type="button" ref={studyCloseRef} className="btn btn-icon btn-ghost" onClick={()=>setStudyOpen(false)} aria-label="Close study panel"><X size={20}/></button></div>
        <div className="study-panel-tabs" role="tablist" aria-label="Study panel">{[['connections','Connections'],['refs','Cross-refs'],['notes','Notes'],['commentary','Commentary'],['sermons','Sermons'],['library','Library'],['tools','Tools']].map(([id,label])=><button type="button" key={id} role="tab" aria-selected={panelTab===id} className={panelTab===id?'is-active':''} onClick={()=>selectTab(id)}>{label}</button>)}</div>
        <div className="study-panel-body">
        {sessionMode&&sessionSermonId&&<SermonBiblePanel sermonId={sessionSermonId} onClose={()=>setSessionSermonId('')} onPassage={goTo}/>}
        {panelTab==='refs'&&<>{showCrossRefs && (
            <div className="card bible-card bible-card-xrefs" style={{ padding: '16px 20px' }}>
              <div className="card-kicker mb-2">Cross References</div>
              {selectedSorted.length === 0 ? (
                <p className="text-sm" style={{ opacity: 0.6 }}>
                  Tap a verse to see related verses.
                </p>
              ) : crossRefLoading ? (
                <div className="flex items-center gap-2 text-sm" style={{ opacity: 0.7 }}>
                  <Loader2 size={14} strokeWidth={2.75} className="animate-spin" /> Loading cross references…
                </div>
              ) : crossRefData === false ? (
                <p className="text-sm" style={{ opacity: 0.6 }}>
                  Couldn't load cross references for this chapter.
                </p>
              ) : crossRefData ? (
                <CrossReferences data={crossRefData} book={book} chapter={chapter} verses={selectedSorted} onGoTo={goTo} noteTarget={noteTarget} />
              ) : null}
              <p className="mt-2" style={{ fontSize: 11, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
                Cross references from OpenBible.info (CC BY 4.0), via the{' '}
                <a href="https://bible.helloao.org" target="_blank" rel="noopener noreferrer">
                  Free Use Bible API
                </a>
              </p>
            </div>
          )}

        </>}
        {panelTab==='commentary'&&<>{showCommentary && (
                  <div className="card bible-card bible-card-commentary" style={{ padding: '16px 20px' }}>
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <div className="card-kicker">Commentary</div>
                      <select className="input" aria-label="Commentary" style={{ width: 'auto', maxWidth: '100%' }} value={activeCommentaryId} onChange={(e) => setCommentaryId(e.target.value)}>
                        {commentariesForBook(book).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {commentaryLoading ? (
                      <div className="flex items-center gap-2 text-sm" style={{ opacity: 0.7 }}>
                        <Loader2 size={14} strokeWidth={2.75} className="animate-spin" /> Loading commentary…
                      </div>
                    ) : commentaryData === false ? (
                      <p className="text-sm" style={{ opacity: 0.6 }}>
                        This commentary has no notes on this chapter, or couldn’t be loaded. Try another commentary.
                      </p>
                    ) : commentaryData ? (
                      <div className="flex flex-col gap-3">
                        {commentaryData.chapter.content.map((block, i) => {
                          const nextNumber = commentaryData.chapter.content[i + 1]?.number
                          const rangeLabel = nextNumber && nextNumber > block.number + 1 ? `${block.number}–${nextNumber - 1}` : block.number
                          const isActive =
                            selectedSorted.length > 0 &&
                            selectedSorted[0] >= block.number &&
                            (nextNumber == null || selectedSorted[0] < nextNumber)
                          return (
                            <div
                              key={i}
                              ref={isActive ? activeCommentaryBlockRef : null}
                              style={{ background: isActive ? 'var(--color-accent-100)' : 'transparent', padding: 8, borderRadius: 10 }}
                            >
                              <div className="card-meta mb-1">Verse {rangeLabel}</div>
                              <div style={{ fontSize: 14, lineHeight: 1.6 }}>
                                <ExcerptNote
                                  text={block.content.join('\n\n')}
                                  noteTarget={noteTarget}
                                  linkRefs={commentaryLinkRefs(activeCommentaryId, book, chapter, goTo)}
                                  source={commentarySourceFor(
                                    STUDY_COMMENTARIES.find((c) => c.id === activeCommentaryId) || { id: activeCommentaryId, name: commentaryData.commentary?.name || 'Commentary' },
                                    book, chapter, { from: block.number, to: nextNumber == null ? null : Math.max(block.number, nextNumber - 1) },
                                  )}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : null}
                    <p className="mt-2" style={{ fontSize: 11, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
                      {commentaryData?.commentary?.name || 'Commentary'} — via the{' '}
                      <a href="https://bible.helloao.org" target="_blank" rel="noopener noreferrer">
                        Free Use Bible API
                      </a>
                    </p>
                  </div>
                )}

          <button className="btn btn-ghost" aria-haspopup="dialog" disabled={!compareVerses.length} onClick={()=>setShowCommentaryCompare(true)}>Compare commentaries</button></>}
        {panelTab==='connections'&&<PassageConnections connections={connections} passageRef={connectedRef} book={book} onOpen={openVerseNote} sessionNoteId={sessionNoteId} onBrowseSermons={()=>selectTab('sermons')}/>}
        {panelTab==='sermons'&&<><PassageConnections only="sermons" connections={connections} passageRef={connectedRef} book={book} onOpen={openVerseNote}/><PassageSermons reference={passageRef} selectedVerses={selectedSorted} split/></>}
        {panelTab==='notes'&&<PassageConnections only="notes" connections={connections} passageRef={connectedRef} book={book} onOpen={openVerseNote} sessionNoteId={sessionNoteId}/>}
        {panelTab==='library'&&<PassageConnections only="library" connections={connections} passageRef={connectedRef} book={book} onOpen={openVerseNote}/>}
        {panelTab==='tools'&&<><StudySection title="Study Tools for This Passage" className="bible-card bible-card-tools"><div className="bible-tool-grid">
          <button aria-pressed={panelTab==='refs'} onClick={()=>selectTab('refs')}><Link2/>Cross-References</button>
          <button onClick={()=>{const v=displayedVerses?.find(v=>selectedVerses.has(v.number))||displayedVerses?.[0];if(v)openWordStudy(v,readingTranslation)}} disabled={!displayedVerses?.length}><Languages/>Word Study <small>Strong’s details</small></button>
          <button onClick={()=>{setWordStudy(null);setVariantRequest({book,bookNumber:CANONICAL_BOOKS.indexOf(book)+1,chapter,verse:[...selectedVerses][0]||null})}}><FileText/>Textual Variants <small>Greek edition comparisons</small></button>
          <button aria-pressed={showCompare} onClick={()=>setShowCompare(v=>!v)}><BookOpen/>Translation Compare</button>
          <button aria-pressed={versePanel?.kind==='interlinear'} disabled={!displayedVerses?.length} onClick={()=>openVersePanel('interlinear')}><Languages/>Interlinear <small>{CANONICAL_BOOKS.indexOf(book)<39?'Hebrew':'Greek'} word by word</small></button>
          <button aria-pressed={versePanel?.kind==='parallel'} disabled={!displayedVerses?.length} onClick={()=>openVersePanel('parallel')}><Columns3/>Every Translation <small>One verse, side by side</small></button>
          <button onClick={()=>draftNote()}><NotebookPen/>Study Notes</button>
          <button onClick={()=>draftNote(true)}><ChartColumn/>Passage Analysis <small>Guided note</small></button>
          <AtlasContextButton reference={connectedRef} label="Biblical Maps" view="map" className=""/>
          <AtlasContextButton reference={connectedRef} label="Timeline" view="timeline" className=""/>
          <CharacterContextButton reference={connectedRef} text={(displayedVerses||[]).filter(v=>inRange(v)&&(!selectedSorted.length||selectedSorted.includes(v.number))).map(v=>v.text).join(" ")} label="Character Explorer" className=""/>
        </div><div className="flex flex-wrap gap-2"><button className="btn btn-secondary" onClick={()=>selectTab('commentary')}>Open commentary</button><button className="btn btn-secondary" aria-haspopup="dialog" disabled={!compareVerses.length} onClick={()=>setShowCommentaryCompare(true)}>Compare commentaries</button></div></StudySection><StudySection title="Quick Insights" className="bible-card bible-card-insights"><p className="bible-muted">Questions to guide your study of {passageRef}.</p><dl className="bible-insights"><dt>Key Themes</dt><dd>Which words or ideas are repeated?</dd><dt>Key People</dt><dd>Who is speaking, acting, or being addressed?</dd><dt>Key Places</dt><dd>Where does this passage take place?</dd><dt>Key Doctrines</dt><dd>What does this reveal about God and His work?</dd></dl><button className="btn btn-ghost" onClick={()=>draftNote(true)}>Capture your insights →</button></StudySection></>}
        </div>
      </aside>
      {sessionMode?<div className="session-note-column">{sessionNoteId?<SessionNote key={sessionNoteId} id={sessionNoteId} saveRef={sessionSaveRef} currentPassage={connectedRef}/>:<aside className="card session-note session-note-empty"><h2>Study notes</h2><p>Select a note or choose New note in the session bar to write alongside your passage.</p></aside>}</div>:searchParams.get('sermon')?<SermonBiblePanel/>:null}
      {verseNote&&<PassageNoteDialog key={verseNote.id} note={verseNote} books={connections.allBooks} onSaved={()=>{}} onClose={()=>{setVerseNote(null);connections.reload()}}/>}
    </div> : <section className="bible-search-results"><button className="btn btn-secondary mb-3" onClick={()=>setViewMode('Read')}>← Return to {passageRef}</button>
          <div className="flex items-center gap-3 flex-wrap mb-4">
            <div className="relative flex-1" style={{ minWidth: 220 }}>
              <SearchIcon size={15} strokeWidth={2.75} className="absolute top-1/2 -translate-y-1/2" style={{ left: 14, opacity: 0.5 }} />
              <input
                className="input"
                style={{ paddingLeft: 36 }}
                placeholder="Search every verse — e.g. faith, shepherd, born again"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>
            <select
              className="input"
              style={{ width: 'auto' }}
              value={searchTestament}
              onChange={(e) => {
                setSearchTestament(e.target.value)
                setSearchBook('')
              }}
            >
              <option value="">Whole Bible</option>
              <option value="OT">Old Testament</option>
              <option value="NT">New Testament</option>
            </select>
            <select className="input" style={{ width: 'auto' }} value={searchBook} onChange={(e) => setSearchBook(e.target.value)}>
              <option value="">Any book</option>
              {(searchTestament === 'OT' ? OT_BOOKS : searchTestament === 'NT' ? NT_BOOKS : CANONICAL_BOOKS).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {searching ? (
            <div className="text-center py-16" style={{ opacity: 0.5 }}>
              Searching…
            </div>
          ) : !searchQuery.trim() ? (
            <p style={{ opacity: 0.5 }}>Start typing to search the whole Berean Standard Bible.</p>
          ) : searchResults?.length === 0 ? (
            <div className="text-center py-16" style={{ opacity: 0.5 }}>
              No verses match that search.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {(searchResults || []).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className="card sm:!flex-row items-start gap-3 text-left hover:shadow-sm"
                  style={{ padding: '12px 16px' }}
                  onClick={() => goTo(v.book_name, v.chapter, v.verse)}
                >
                  <span className="tag tag-accent shrink-0">
                    {v.book_name} {v.chapter}:{v.verse}
                  </span>
                  <span className="scripture-text">{highlightTerms(v.text, searchQuery)}</span>
                </button>
              ))}
            </div>
          )}

    </section>}
    {showPicker && <BookPickerDialog initialBook={book} onPick={goTo} onClose={()=>setShowPicker(false)}/>}
  </div>
}
