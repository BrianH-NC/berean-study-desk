// Release notes shown on the What's New page. The newest entry (first in the
// list) is the app's version number, so shipping an update means adding an
// entry here: bump the minor version for new features, the patch version for
// fixes and polish only. Keep wording about what the reader can now do.
export const CHANGELOG = [
  {version:'1.43.0',date:'2026-12-27',title:'Study Series & Publishing Studio',changes:[
    {kind:'new',text:'Plan manuscript roadmaps, copy existing studies without changing their original text, PDFs or responses, and compile selected studies into a book.'},
    {kind:'new',text:'Edit and reorder structured manuscript sections, add artwork and citations, review formatted sections, autosave drafts and capture immutable revisions.'},
    {kind:'new',text:'Bring selected saved research evidence, Notes, Library records, Sessions, Atlas and Character context into a source ledger. Request optional Claude editorial suggestions.'},
    {kind:'new',text:'Create reading, booklet, custom-trim book interior and reflowable EPUB editions with Scripture reference indexes, configurable typography and front matter. Save private publication archives.'},
  ]},
  {version:'1.42.0',date:'2026-12-27',title:'Biblical Character Explorer',changes:[
    {kind:'new',text:'Explore 108 curated Scripture-linked characters, including the kings of Israel and Judah. Filter by period, testament, role, nation, theme and biblical book.'},
    {kind:'new',text:'Browse original AI-generated portrait artwork, hide portraits, download or optionally generate a new artistic interpretation through a configured image provider.'},
    {kind:'new',text:'Explore relationships, genealogies, key readings, overlapping reigns, Atlas records and side-by-side character comparisons.'},
    {kind:'new',text:'Open live Scripture references, start guided study, save source-linked Notes and Research Project resources, and find related saved material.'},
    {kind:'new',text:'Ask Claude for character study guidance, targeted research or comparison. Explicitly save unverified suggestions as evidence or Notes.'},
    {kind:'improved',text:'Find characters from Bible, Studies, Atlas, Search and Inductive Study tools. Resume recent profiles on Today. No existing data migration required.'},
  ]},
  {
    version: '1.41.0',
    date: '2026-12-27',
    title: 'Inductive Study Mode',
    changes: [
      {kind:'new',text:'Guide a Study Session through Observation, Historical Context, Interpretation, Theological Synthesis and Application. Existing freeform sessions remain available.'},
      {kind:'new',text:'Record verse-linked findings, questions, stage progress and evidence alongside an anchored Scripture reader with translation comparison, Word Study and your existing Bible highlights.'},
      {kind:'new',text:'Open Atlas, Timeline, commentaries, cross-references, Library sources and other tools without leaving your guided study. Add linked evidence or questions to Research Projects.'},
      {kind:'new',text:'Optional Claude assistance offers Guide Me, Challenge My Findings and Research Assistance. No AI request is automatic; saved findings are shared only when selected.'},
      {kind:'new',text:'Search inductive findings, resume from Today, save Notes snapshots, send prayers and Scripture to existing review tools, and export Markdown, printable worksheets or discussion guides.'},
      {kind:'improved',text:'Inductive progress autosaves using the current private study session, with optimistic conflict detection and local draft recovery. No database migration or re-import needed.'},
    ],
  },
  {
    version: '1.40.0',
    date: '2026-12-27',
    title: 'Biblical Atlas & Timeline',
    changes: [
      {kind:'new',text:'Explore a native atlas of biblical locations, historical regions, physical geography and selected schematic journeys. Search by place, historical period or Scripture.'},
      {kind:'new',text:'Compare the kings of Israel and Judah on chronological tracks alongside prophets, regional powers and events; relative dates and disputed identifications are labeled.'},
      {kind:'new',text:'Browse a curated archaeology collection with source records, Scripture links and evidence notes.'},
      {kind:'new',text:'Open historical context from Bible Study, Study Sessions and Studies without leaving your reading position. Atlas records appear in global search.'},
      {kind:'new',text:'Capture an atlas record in Notes or one or more Research Projects, see related Library and Studies resources, save device-local bookmarks and views, and print maps or timelines.'},
    ],
  },
  {
    version: '1.39.2',
    date: '2026-12-27',
    title: 'Capture Scripture and sources from studies',
    changes: [
      { kind: 'new', text: 'Save a displayed Scripture passage in its selected translation directly to Notes, or add its cited reference to one or more Research Projects without leaving the study.' },
      { kind: 'new', text: 'Save a numbered footnote as a source note, with a link back to the study, and add it to Research Projects from the same popup.' },
      { kind: 'fixed', text: 'Parenthetical chapter-and-verse citations now inherit the most recent explicit Bible book within the same study section, including cross-chapter references.' },
    ],
  },
  {
    version: '1.39.0',
    date: '2026-12-27',
    title: 'Read Scripture and citations without leaving a study',
    changes: [
      { kind: 'new', text: 'Tap Scripture references throughout imported and generated studies. One to five verses open a compact preview in your default Bible translation; longer passages open a dedicated Scripture reader.' },
      { kind: 'new', text: 'Read longer passages chapter by chapter in a slide-over reader, with a full-screen layout on phones and a Back to study action that restores your reading position.' },
      { kind: 'new', text: 'Open numbered citations to read the corresponding source note in place. Scripture and existing web links within citations are also clickable; web sources open in a new tab.' },
      { kind: 'improved', text: 'These links are created when you read a study. No re-import, PDF changes or editing of your saved responses is required.' },
    ],
  },
  {
    version: '1.38.1',
    date: '2026-12-27',
    title: 'Research Projects dashboard loads correctly',
    changes: [
      { kind: 'fixed', text: 'Research Projects and Continue your research on Today now load project summaries and evidence correctly, without relying on a nonexistent database relationship. Existing project data and links are unchanged.' },
    ],
  },
  {
    version: '1.38.0',
    date: '2026-12-27',
    title: 'Research Projects',
    changes: [
      { kind: 'new', text: 'Organize long-running biblical and theological research in private projects, with objectives, tags, status, milestones and next steps.' },
      { kind: 'new', text: 'Collect existing Scripture passages, notes, quotations, books including Logos, study sessions, studies, sermons, podcasts, Doctrine Checks, topics and digital annotations without copying or moving the originals.' },
      { kind: 'new', text: 'Track questions, link supporting evidence and record working conclusions. Start new notes, sessions and studies from a project.' },
      { kind: 'new', text: 'Continue research from Today, find projects in Search and export selected project material as a study packet. Project records are included in your data export.' },
      { kind: 'improved', text: 'Archive projects or duplicate their structure as a template. Removing a project or association never removes the original saved materials.' },
    ],
  },
  {
    version: '1.37.1',
    date: '2026-12-27',
    title: 'Imported study tables keep their rows',
    changes: [
      { kind: 'fixed', text: 'Wrapped lines in a study PDF now stay inside the correct table cells and rows. Re-read imported on Studies repairs existing imports from the original Reading Edition while retaining your answers and attached PDFs.' },
    ],
  },
  {
    version: '1.37.0',
    date: '2026-12-27',
    title: 'Study Sessions are back on the Study Desk',
    changes: [
      { kind: 'new', text: 'Study Sessions is a main navigation destination on desktop and at the top of More on phones, with your existing sessions preserved.' },
      { kind: 'new', text: 'Find, resume, rename, archive and restore sessions in the dedicated workspace. Recent activity brings the last-used session to the top.' },
      { kind: 'improved', text: 'Start or open a session directly from Bible Study, without opening the View menu. Your saved layouts are still your study sessions.' },
      { kind: 'new', text: 'Continue studying on Today opens your most recently used active session in one tap.' },
    ],
  },
  {
    version: '1.36.1',
    date: '2026-12-27',
    title: 'More cover drawings come through',
    changes: [
      { kind: 'fixed', text: 'Importing or re-reading a study now picks up cover drawings made of a few large shapes, such as a shield or a city outline, not only detailed ones.' },
    ],
  },
  {
    version: '1.36.0',
    date: '2026-12-26',
    title: 'Doctrine Check for the bookstore, and passage-centered Bible Study',
    changes: [
      { kind: 'new', text: 'Quick Check is the default for ISBN scans, books, authors and bulk assessments. It gives a preliminary AI verdict without requiring you to own the book or paste an excerpt.' },
      { kind: 'new', text: 'Research Check searches public sources with citations actually returned by the search; Textual Analysis matches quotations against excerpts you supply. A new assessment preserves the previous report and linked notes.' },
      { kind: 'improved', text: 'Core evangelical beliefs form the assessment standard. The Baptist perspective, baptism and church polity are separate distinctives; Baptist Faith & Message and other confessional comparisons are optional. Historical reports retain their original framework.' },
      { kind: 'new', text: 'Bible Study brings Notebook entries, book highlights, passage notes, sermons and Doctrine Checks into a passage-centered Connections tab, with accurate reference overlap and links to your material.' },
      { kind: 'fixed', text: 'The app version and What’s New now reflect these releases.' },
    ],
  },
  {
    version: '1.35.1',
    date: '2026-12-25',
    title: 'Study PDFs open on iPhone, and illustrations come through',
    changes: [
      { kind: 'fixed', text: 'The Reading PDF and Booklet PDF buttons on the Studies page work again, including in Safari on iPhone.' },
      { kind: 'fixed', text: 'Imported studies now bring over their illustrations (maps, timelines, diagrams and the cover drawing) as pictures in the reader and in the PDF editions the app builds.' },
      { kind: 'new', text: 'Re-read imported (on the Studies page) and Re-read PDF (on a study) read studies you already imported again from their saved Reading Edition, keeping your written answers, series, numbers and themes.' },
    ],
  },
  {
    version: '1.35.0',
    date: '2026-12-25',
    title: 'Studies, for your long-form study guides',
    changes: [
      { kind: 'new', text: 'A Studies page files your study guides by category, then series, with theme tags you can filter across every series. The Heart of a King · Judah and · Israel sit together as one family.' },
      { kind: 'new', text: 'Each study reads in the app with its contents beside it, and you can open or print its Reading Edition (5.5 × 8.5 in) and Booklet Printing Edition (US Letter landscape, imposed for folding).' },
      { kind: 'new', text: 'Questions and journal prompts have a writing box under them, and what you write is saved with the study.' },
      { kind: 'new', text: 'Import PDFs: choose both editions of your studies at once. The Reading Edition is read into the app and the booklet is attached for printing.' },
      { kind: 'new', text: 'New study: describe a topic and the study is planned, then written section by section at the series’ standards (from your ChatGPT prompts), then made into both PDF editions. You can leave and continue later.' },
      { kind: 'new', text: 'Each series keeps its own standards, which you can read and edit before writing the next study.' },
    ],
  },
  {
    version: '1.34.0',
    date: '2026-12-22',
    title: 'Every new book gets a shelf label',
    changes: [
      { kind: 'new', text: 'When you add a print book, its suggested shelf label appears straight away with the reason for it and the surname it files under. Tap Use this label, change it, or skip for now. This works for a single book, a wishlist book you now own, and books added from a reading list or a Doctrine Check.' },
      { kind: 'new', text: 'After adding books from a shelf photo or a CSV import, Label Review opens on just those books with their suggestions ready.' },
      { kind: 'new', text: 'Library and Today show how many print books still need a shelf label, with a link to label them. Ebooks you uploaded as a PDF or EPUB are left out, and no longer show a No label tag.' },
      { kind: 'improved', text: 'A shelf label can only use a category and subcategory from the shelf plan, however it is saved.' },
    ],
  },
  {
    version: '1.33.1',
    date: '2026-12-21',
    title: 'Reading plans on Today and on the book',
    changes: [
      { kind: 'improved', text: 'Today shows each reading plan’s next reading, with a check to mark it done and a link to open it. A book’s page in Library shows its plan the same way.' },
      { kind: 'fixed', text: 'Making a reading plan from a contents photo on a phone now lets you choose a photo from your camera roll as well as take a new one.' },
    ],
  },
  {
    version: '1.33.0',
    date: '2026-12-21',
    title: 'Reading plans from a book’s contents',
    changes: [
      { kind: 'new', text: 'Make a reading plan for a book from a photo of its table of contents. Choose a finish date and the days you read, and each day’s reading ends at a chapter break; long chapters are split into parts.' },
      { kind: 'new', text: 'Check the chapters and page numbers it read before the plan is made, untick the notes or index, or type the chapters in yourself.' },
      { kind: 'new', text: 'Start from Make a reading plan on a book’s page in Library, or From a contents photo on Reading Plans.' },
    ],
  },
  {
    version: '1.32.0',
    date: '2026-12-21',
    title: 'Lamplight, the evening theme',
    changes: [
      { kind: 'new', text: 'Lamplight is a warm dark theme for evening study. It follows your device: when your phone or computer switches to dark, so does the Study Desk.' },
      { kind: 'new', text: 'Settings › Appearance lets you choose Automatic, Light or Lamplight on each device.' },
      { kind: 'improved', text: 'Verse highlights keep their colors in Lamplight as soft, darker tints, so the text stays easy to read.' },
    ],
  },
  {
    version: '1.31.0',
    date: '2026-12-21',
    title: 'D-Group beside the sermon',
    changes: [
      { kind: 'new', text: 'A sermon’s page shows its D-Group session alongside: the meeting date, each guide’s status, and links to open or print it. Without a session yet, Build this week’s session drafts one for Friday.' },
      { kind: 'improved', text: 'The sermon list keeps to search and series until you have 20 sermons; then Filters appears.' },
    ],
  },
  {
    version: '1.30.0',
    date: '2026-12-20',
    title: 'A quieter note editor',
    changes: [
      { kind: 'improved', text: 'Select text in a note to format it: bold, italic, underline, link, quote, list and highlight colors appear beside your selection.' },
      { kind: 'new', text: 'Type / in a note to insert Bible verses, scanned text, an image, a heading, a list or a quote. Keep typing to narrow the list, and press Enter to choose. + Insert in the bar above the note opens the same list.' },
      { kind: 'improved', text: 'On a phone, a formatting bar sits just above the keyboard while you write.' },
      { kind: 'new', text: 'The Bible’s study panel has a Library tab: books in your library on the Bible book you’re reading, quotation notes that cite the passage, and Doctrine Checks that cite it. The Notes tab now keeps to your notes, prayers, topics and saved layouts.' },
    ],
  },
  {
    version: '1.29.0',
    date: '2026-12-20',
    title: 'Fewer pages, same tools',
    changes: [
      { kind: 'improved', text: 'Quotations are now a kind of note. Choose New › Quotation in Notes, or New quotation on a book’s Quotations tab, to save a passage with its book, page and your reflection. Filter Notes by Quotations to see them all.' },
      { kind: 'improved', text: 'Study sessions are now saved layouts in the Bible. Choose Save this layout in the View menu to keep the passage, translations, commentary, sermon and note together, and Open a layout to come back to it. Your saved sessions are there as layouts.' },
      { kind: 'improved', text: 'Review & memorize shows on Today when cards are due. Add verses with Memorize in the Bible’s selection bar, or a quotation with Add to review in its note menu.' },
      { kind: 'improved', text: 'Build a study packet from any note’s menu in Notes: choose Export as packet, then add more notes, sermons and passages.' },
      { kind: 'improved', text: 'Strong’s lookup and Textual variants now have their own Word study page in More.' },
      { kind: 'improved', text: 'Tags on notes, books, sermons and podcasts open their topic page. Topics left the More menu; press Ctrl K and type a topic’s name to jump to it.' },
      { kind: 'improved', text: 'Study reminders are gone; Today now shows your reading plan and any review cards due.' },
    ],
  },
  {
    version: '1.28.0',
    date: '2026-12-20',
    title: 'Highlight verses in six colors',
    changes: [
      { kind: 'new', text: 'Select verses in the Bible and choose Highlight to color them. Each of the six colors has a label: Promise, Command, God’s character, Sin, Prayer and Key verse. A highlight shows in every translation, and picking a new color or Remove highlight changes it.' },
      { kind: 'new', text: 'Rename any label from the Highlight menu. My highlights, in the View menu, lists every highlighted verse in Bible order and filters by label; choose one to open it.' },
      { kind: 'improved', text: 'Highlights in your PDF and EPUB books use the same six colors and labels. Highlights you made before keep their colors.' },
      { kind: 'improved', text: 'Choose the color for Names of God, Holy Spirit and Repeated words in the View menu.' },
    ],
  },
  {
    version: '1.27.0',
    date: '2026-12-20',
    title: 'Scan a book, see its verdict',
    changes: [
      { kind: 'new', text: 'Scanning a barcode on Doctrine Check now shows a short result card right away: the book, whether it’s already in your library, and its verdict if it has been checked before, with the summary and main concern. No new check is run for a book that already has one.' },
      { kind: 'new', text: 'If one of your author rules covers the book, the card shows that verdict. For a book that hasn’t been checked, one tap runs the check and the verdict appears in the same card, with Full report and Scan another underneath.' },
      { kind: 'improved', text: 'If a barcode doesn’t match a book, the card says so and offers Scan again or Type the title.' },
    ],
  },
  {
    version: '1.26.0',
    date: '2026-12-03',
    title: 'An easier Bible reader, especially on phones',
    changes: [
      { kind: 'improved', text: 'The Bible scrolls as one page. The chapter no longer sits in its own scrolling box, and neither does commentary, so your finger only ever moves one thing.' },
      { kind: 'improved', text: 'A slim bar stays at the top while you read, with the previous and next chapter arrows, the book and chapter picker, the translation and a View menu. At the end of each chapter, buttons take you on to the next one or back to the last.' },
      { kind: 'improved', text: 'On phones and tablets, Study opens cross references, commentary, sermons, notes and tools in a sheet that slides up over the text. Choosing Cross-refs on selected verses opens it straight to them, and following a reference closes it and takes you there.' },
      { kind: 'improved', text: 'On phones, parallel translations read verse by verse: each verse in your reading translation with the others underneath, so there is no sideways scrolling.' },
      { kind: 'improved', text: 'Parallel translations, highlights, Interlinear and Fullscreen now live together in the View menu, and buttons on the Bible page are bigger and easier to tap.' },
    ],
  },
  {
    version: '1.25.0',
    date: '2026-12-02',
    title: 'D-Group guides: discussion questions instead of exercises',
    changes: [
      { kind: 'improved', text: 'New D-Group discussion guides are plain discussion questions: observation questions in Look Closely, interpretation questions under each of the sermon’s points in Dig In, and application questions in Make It Personal. The rating scales, dials, matching, fill-in tables, checklists and other worksheet exercises are gone, and Read the Text shows the ESV passage without marking instructions.' },
      { kind: 'improved', text: 'The leader guide gives a suggested answer, or what to listen for, for every question in the discussion guide, and no longer includes the cut-out scenario cards.' },
      { kind: 'improved', text: 'The session page counts this week’s observation, interpretation and application questions. Guides drafted earlier keep their exercises until you redraft them; redrafting one section swaps its exercises for questions.' },
    ],
  },
  {
    version: '1.24.0',
    date: '2026-12-02',
    title: 'Logos covers and the Akin Library',
    changes: [
      { kind: 'new', text: 'Logos resources now show their cover art in the Logos Library, on their page and in Reading Now.' },
      { kind: 'new', text: 'Logos resources that are also on the Akin Library list now carry an Akin Library badge, with a star for Akin’s first picks. Filter the Logos Library to show only those, or only the first picks.' },
      { kind: 'new', text: 'On the Akin Library list, books you own in Logos now say In Logos instead of In your library.' },
    ],
  },
  {
    version: '1.23.0',
    date: '2026-12-01',
    title: 'Logos Library',
    changes: [
      { kind: 'new', text: 'A separate Logos Library holds your Logos Bible Software resources. Import the CSV from Logos (Library › Export library) and each resource is filed into the same categories and shelf order as your printed books: commentaries by Bible book in canonical order, then by author. Lexicons, journals and Logos tools get shelves of their own.' },
      { kind: 'new', text: 'Mark a Logos resource Reading, To Read or Finished right from the list. Reading resources appear under Continue reading and on Today, and you can build a reading plan or take notes on them like any book.' },
      { kind: 'new', text: 'Each resource has an Open in Logos button, and you can change its category from its page. Importing a newer export adds new resources and refreshes details without touching your reading status or notes.' },
    ],
  },
  {
    version: '1.22.0',
    date: '2026-11-29',
    title: 'Podcasts library',
    changes: [
      { kind: 'new', text: 'A new Podcasts library holds the Two Journeys Bible Study Podcast with Andy Davis and Wes Treadway, starting with Romans and 1 Peter. Each episode has its audio, the full transcript by speaker, an outline of how the discussion moves through the passage, a description, topics, and the Scripture it mentions.' },
      { kind: 'new', text: 'Import another series by pasting its Two Journeys link under Import a series. Episodes already in your library are skipped.' },
      { kind: 'new', text: 'Topic pages now have a Podcasts tab, so an episode tagged Election shows up on the Election topic.' },
    ],
  },
  {
    version: '1.21.0',
    date: '2026-11-26',
    title: 'Sermon outlines',
    changes: [
      { kind: 'new', text: 'Each sermon has an Outline tab with the preacher’s own big idea and points, each with its verses and a few sub-points. Verse references open in a preview like elsewhere in the app.' },
      { kind: 'new', text: 'Uploading or pasting a transcript fills in the outline along with the other details, when the outline is empty. Edit it from Edit Sermon: add, remove or reorder points.' },
    ],
  },
  {
    version: '1.20.1',
    date: '2026-11-26',
    title: 'Primary Text can span chapters',
    changes: [
      { kind: 'fixed', text: 'Primary Text now accepts ranges that cross chapters, like 1 Peter 1:22–2:3. The sermon opens at the first verse in Bible Study and matches any verse in the range on passage pages and in Search.' },
      { kind: 'fixed', text: 'D-Group guides drafted from a linked sermon now get its Primary Text instead of a garbled passage reference.' },
    ],
  },
  {
    version: '1.20.0',
    date: '2026-11-26',
    title: 'Sermon details fill themselves from the transcript',
    changes: [
      { kind: 'new', text: 'Upload or paste a sermon transcript and the empty fields fill in for you: title, speaker, series, Primary Text, a short description and 3–6 topics. Church defaults to Parkside Baptist Church, and Speaker to Chase Jenkins when the transcript doesn’t name the preacher.' },
      { kind: 'new', text: 'Anything you’ve already typed is never replaced. Topics reuse your existing Topics names, and the ones you keep are linked to their Topics pages when you save.' },
      { kind: 'new', text: 'A Fill details from transcript button runs it again, for example after clearing a field.' },
    ],
  },
  {
    version: '1.19.1',
    date: '2026-11-26',
    title: 'Print spine labels on sideways label stock',
    changes: [
      { kind: 'new', text: 'Print shelf labels has a Stock choice with presets for 56-per-sheet spine labels and for sideways 1½″ × 1″ labels at 32 or 50 per sheet. On sideways stock each label prints turned 90°, so it reads upright once it’s on the spine.' },
    ],
  },
  {
    version: '1.19.0',
    date: '2026-11-26',
    title: 'Doctrine color bar on spine labels, author rules and bulk checks',
    changes: [
      { kind: 'new', text: 'Spine labels print a color bar across the top for the book’s Doctrine Check verdict: green Sound, amber Caution, red Concern, blue Baptism/Polity Distinctive, gray Unable to Assess. Books without a verdict print with no bar until they’re checked.' },
      { kind: 'new', text: 'Author rules give authors you trust a standing verdict, like Beeke as Baptism/Polity Distinctive. Rules are private to your Library, win over an AI check, and show as “your rule” on the book.' },
      { kind: 'new', text: 'The Doctrine verdict filter has a Not assessed choice, so you can find unchecked books and check them together.' },
      { kind: 'new', text: 'Select books in the Library and run Doctrine Check on all of them at once, with a summary of what will run, progress as it goes and a way to stop.' },
    ],
  },
  {
    version: '1.18.0',
    date: '2026-11-26',
    title: 'Shelf labels for your physical library',
    changes: [
      { kind: 'new', text: 'Every book can carry a three-line spine label: main category, subcategory and author filing name, like COMM / 1 PET / ELLIOTT. Set it from the Shelf label card on the book, with a live preview at printed size.' },
      { kind: 'new', text: 'Library has a Shelf order sort beside Category, filters for label category, subcategory and unlabeled books, and the label on every book in each view.' },
      { kind: 'new', text: 'Print shelf labels lays labels out in shelf order on 1″ × 1½″ spine label sheets, 56 to a page, with adjustable sizes, a calibration sheet and a start position for partly used sheets. Long names shrink to fit, and anything that still won’t fit is flagged before you print.' },
      { kind: 'new', text: 'Label review loads a classification file and matches it to your books by ISBN for review before anything is applied, and suggests labels for books that don’t have one.' },
    ],
  },
  {
    version: '1.17.0',
    date: '2026-11-26',
    title: 'A much faster barcode scanner',
    changes: [
      { kind: 'improved', text: 'The ISBN scanner uses a new, much faster decoder and a sharper camera feed, so it locks onto a barcode in a fraction of the time. It loads in the background before you tap Scan.' },
      { kind: 'new', text: 'A box shows where to hold the barcode, and phones that support it get a light button for dim shelves.' },
    ],
  },
  {
    version: '1.16.3',
    date: '2026-11-25',
    title: 'Reading plan moves between passages',
    changes: [
      { kind: 'fixed', text: 'Next in the reading plan bar now opens the next passage in the reader, not only the bar.' },
      { kind: 'improved', text: 'The three markers in the reading plan bar are clickable, so you can jump to any of the day’s readings.' },
      { kind: 'fixed', text: 'The latest sermon on Today shows its passage instead of [object Object].' },
    ],
  },
  {
    version: '1.16.2',
    date: '2026-11-24',
    title: 'Clean passage in D-Group headers',
    changes: [
      { kind: 'fixed', text: 'D-Group sessions show the passage as a plain reference, like 1 Peter 2:15–17, in the session header and on the printed guides.' },
    ],
  },
  {
    version: '1.16.1',
    date: '2026-11-23',
    title: 'Cleaner road and circles exercises in print',
    changes: [
      { kind: 'fixed', text: 'The two-ditches road and the concentric circles exercises no longer print overlapping text. Road labels wrap above the road, and the circles are numbered with a key beside them.' },
    ],
  },
  {
    version: '1.16.0',
    date: '2026-11-23',
    title: 'D-Group: the discussion guide and leader guide',
    changes: [
      { kind: 'new', text: 'Each D-Group session now drafts two guides in the format you use on Fridays. The discussion guide opens with a psalm, then warm-up, Mark the Text beside the ESV passage, observation questions, a Greek word study, Dig In questions tied to the sermon’s own points and quotes, Make It Personal, prayer in pairs and This Week, closing with a benediction psalm.' },
      { kind: 'new', text: 'Every guide includes at least six interactive exercises picked for that week: rating scales, dials, a two-ditches road, market booths, name tags, matching, fill-in tables, put-off and put-on, chains, circles and checklists.' },
      { kind: 'new', text: 'The leader guide is built from the discussion guide: timing that adds to 60 minutes, what to cut when you run short, prep for Friday, background, an answer key, section-by-section notes, guardrails, gentle notes on any sermon slips, and a page of four cut-out scenario cards.' },
      { kind: 'new', text: 'Review each section before you print. Edit its wording, or redraft just that section, then print to PDF in the Parkside colors.' },
    ],
  },
  {
    version: '1.15.0',
    date: '2026-11-23',
    title: 'D-Group sessions, sermons by series, and calmer Library, Notes and Doctrine Check',
    changes: [
      { kind: 'new', text: 'D-Group sessions: from a sermon, choose Build this week’s D-Group session to draft the exegetical study guide, inductive booklet, 4-day prep guide, facilitator script and group text. Edit each one, mark it ready, and print it in the Parkside format; the booklet prints landscape with the ESV text beside the questions.' },
      { kind: 'new', text: 'Today shows the coming D-Group session and how many of its documents are ready.' },
      { kind: 'improved', text: 'Sermons are grouped by series, newest first, and open on the study guide when there is one. Filters sit in one panel.' },
      { kind: 'improved', text: 'Doctrine Check shows the check form first; verdict counts sit in the filter, and the legend opens from How verdicts work.' },
      { kind: 'improved', text: 'Library tabs are All, Reading, Finished and Want to read; filters open from one button above your books.' },
      { kind: 'improved', text: 'Notes shows the list and the note side by side; Details opens on request, and only the note types you use appear as filters.' },
    ],
  },
  {
    version: '1.14.0',
    date: '2026-11-23',
    title: 'A calmer study desk: Today, M’Cheyne and a new look',
    changes: [
      { kind: 'new', text: 'Today is the new start page: your M’Cheyne readings with a checkmark for each, the latest sermon, what you were last reading and writing, the verse of the day, quick capture and recent Doctrine Checks.' },
      { kind: 'new', text: 'The Modified M’Cheyne plan is built in. Start on the day you’re on; earlier days count as read, and a missed day waits as the next unread day.' },
      { kind: 'new', text: 'Open a reading from Today and the Bible shows where you are in the plan, with Mark read and a link to the next reading.' },
      { kind: 'new', text: 'Search everything with Ctrl K: jump to any page, open a passage such as John 3:16, or search Scripture, books and notes.' },
      { kind: 'improved', text: 'Six places in the sidebar: Today, Bible, Notes, Sermons, Library and Doctrine Check. Prayer Journal and the other pages sit under More.' },
      { kind: 'improved', text: 'On your phone, Doctrine Check is the raised button in the middle of the bottom bar and opens the barcode scanner straight away.' },
      { kind: 'improved', text: 'The Bible opens in the ESV, one translation at a time; turn on Parallel to compare. Select verses for Note, Word study, Cross-refs and Copy. Cross-references, commentary, sermons, your notes and study tools sit in one tabbed panel beside the text.' },
      { kind: 'improved', text: 'A new look: lapis blue, Literata for reading, and no banners or page mottos.' },
    ],
  },
  {
    version: '1.13.0',
    date: '2026-11-22',
    title: 'Interlinear, study highlights, every translation and SermonIndex sermons',
    changes: [
      { kind: 'new', text: 'Interlinear in Bible Study: see each verse word by word in Greek (New Testament) or Hebrew (Old Testament, read right to left), with transliteration, the English gloss for that verse and the Strong’s number. Choose a word for its definition, grammar and other occurrences. Step through the chapter verse by verse.' },
      { kind: 'new', text: 'Study highlights: mark the names of God, the Holy Spirit, and the words a passage repeats. In the BSB, NKJV and NASB the pronouns they capitalize for God are marked too. Choose a repeated word to see only that one.' },
      { kind: 'new', text: 'Every Translation: read one verse in all your turned-on translations stacked together, and step verse to verse.' },
      { kind: 'new', text: 'Sermons for this passage now lists SermonIndex’s free sermons on the chapter right in the card: title, preacher, length, and which verses each one opens. Those centred on the chapter come first, and sermons on verses you’ve selected move to the top.' },
      { kind: 'new', text: 'Save to my Sermons: one click adds a SermonIndex sermon to your Sermons library with its summary, topics, main passage and full transcript, timestamps included, ready for Scripture links, a study guide and notes.' },
      { kind: 'new', text: 'Six more free translations to read and compare: the Geneva Bible (1599), Noah Webster’s Bible, the Revised Version (1885), the Bible in Basic English, the Free Bible Version and Translation for Translators.' },
    ],
  },
  {
    version: '1.12.0',
    date: '2026-11-21',
    title: 'Augustine and the Church Fathers on every verse',
    changes: [
      { kind: 'new', text: 'Sermons for this passage now includes Augustine: his 124 tractates on John, his homilies on 1 John, his Sermon on the Mount, his sermons on the Gospels, and his Expositions on all 150 Psalms, so the Church Fathers card now has something for the Psalms too.' },
      { kind: 'new', text: 'Augustine numbers the Psalms the way the Septuagint does, so each exposition is filed under the Psalm number your Bible uses, with his own number beside it.' },
      { kind: 'new', text: 'Every passage now has a Church Fathers card, with a link to Catena’s collection of what the Fathers wrote on each verse of any book of the Bible. Chrysostom and Augustine appear together in it where they preached on the passage.' },
    ],
  },
  {
    version: '1.11.0',
    date: '2026-11-21',
    title: 'SermonIndex and Open the Bible',
    changes: [
      { kind: 'new', text: 'Sermons for this passage now links to SermonIndex’s free audio sermons on the chapter you’re reading, and says roughly how many there are.' },
      { kind: 'new', text: 'It also links to Pastor Colin Smith’s sermons, broadcasts and devotionals on the chapter from Open the Bible, for the chapters he has taught on.' },
    ],
  },
  {
    version: '1.10.0',
    date: '2026-11-21',
    title: 'More sermons for every passage',
    changes: [
      { kind: 'new', text: 'Sermons for this passage now includes John Chrysostom’s verse-by-verse homilies on Matthew, John, Acts and the New Testament letters from Romans to Hebrews. Open a verse in one of those books and the homilies that preach on it appear, with a link to read each one.' },
      { kind: 'new', text: 'New links to John Piper’s messages on the chapter (Desiring God) and to sermons on the chapter from many pastors (SermonCentral), plus R.C. Sproul and Ligonier and John MacArthur (Grace to You) for the whole book.' },
    ],
  },
  {
    version: '1.9.1',
    date: '2026-11-21',
    title: 'Bible Study fills a wide screen',
    changes: [
      { kind: 'improved', text: 'On a PC, the cards under the passage in Bible Study now share the width evenly, two columns on a laptop and three on a wider screen, instead of a long left column beside a short right one. Opening the commentary no longer leaves a blank space beside it.' },
      { kind: 'improved', text: 'Commentary and Cross References now open directly under the Study Tools that opened them, and the sermons are split into a Spurgeon card and an Andy Davis card.' },
    ],
  },
  {
    version: '1.9.0',
    date: '2026-11-20',
    title: 'Clickable citations in every commentary',
    changes: [
      { kind: 'new', text: 'Scripture citations in every commentary are now links that open the verse: Matthew Henry, Calvin, Gill, Clarke, Jamieson-Fausset-Brown, Keil & Delitzsch, Tyndale, Barnes, Burkitt, the Geneva Bible Notes, Scofield, the People’s New Testament and Catena Aurea. Lists such as “Jer 4:4, 31:4,33” link each verse, and so do references like “ver. 16” within the chapter.' },
      { kind: 'improved', text: 'Only citations of verses that exist become links. References to the Apocrypha, Josephus and the like are left as plain text.' },
    ],
  },
  {
    version: '1.8.1',
    date: '2026-11-20',
    title: 'Clickable Treasury references',
    changes: [
      { kind: 'improved', text: 'In the Treasury of Scripture Knowledge, every Scripture reference is now a link that opens that verse, including the ones written without a book name, such as the “8:32” in “Ro 5:10; 8:32”.' },
    ],
  },
  {
    version: '1.8.0',
    date: '2026-11-20',
    title: 'Save excerpts to notes',
    changes: [
      { kind: 'new', text: 'Save a commentary paragraph, or any text you select in a commentary, to a note with its citation: the author, the work, and the verses the note covers. Choose a new note, an existing note, or your study session’s note.' },
      { kind: 'new', text: 'Add a cross-referenced verse to a note from the Cross References panel, as a Scripture quotation filed under both verses.' },
    ],
  },
  {
    version: '1.7.0',
    date: '2026-11-20',
    title: 'Compare commentaries',
    changes: [
      { kind: 'new', text: 'Compare commentaries in Bible Study: choose up to four and read what each says about the verse you selected, side by side, with the range of verses each note covers.' },
      { kind: 'fixed', text: 'In the NIV, NLT, CSB, NKJV, The Message, Amplified, CEV and NASB 2020, words no longer run together where a verse breaks across poetry lines or styled text.' },
    ],
  },
  {
    version: '1.6.0',
    date: '2026-11-20',
    title: 'Cross references you can read',
    changes: [
      { kind: 'improved', text: 'Cross references in Bible Study now show the verse text under each reference, strongest links first, and list all of them instead of only six.' },
      { kind: 'new', text: 'Seven more commentaries in Bible Study: the Treasury of Scripture Knowledge, Barnes, Burkitt, the Geneva Bible Notes, the Scofield Reference Notes, the People’s New Testament and Catena Aurea.' },
      { kind: 'improved', text: 'The commentary list shows only the commentaries that cover the book you’re reading, and switches automatically when you move to a book your choice doesn’t cover.' },
    ],
  },
  {
    version: '1.5.1',
    date: '2026-11-14',
    title: 'Akin Library, 2023 edition',
    changes: [
      { kind: 'improved', text: 'The Akin Library now follows Dr. Akin’s 2023 revised edition, adding about 220 titles, most published since 2018, including new commentaries in the Christian Standard, Kregel, Evangelical Biblical Theological and Baker Commentary series.' },
      { kind: 'improved', text: 'About 70 titles from the 2019 edition that the 2023 edition dropped stay in the list. Only the 2019 Spanish-language section is gone.' },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-11-14',
    title: 'Reading lists',
    changes: [
      { kind: 'new', text: 'Reading lists, under Library: curated reading recommendations, starting with the Akin Library, a suggested theological library of nearly 1,900 titles from Daniel Akin’s “Building a Theological Library.”' },
      { kind: 'new', text: 'Each entry shows whether the book is already in your library or on your wishlist. Add one to your wishlist, or mark it as owned, in a click.' },
      { kind: 'new', text: 'See where your library is thin: progress by section, and filters for first selections, Technical, Pastoral or Devotional level, and what you don’t have yet.' },
      { kind: 'new', text: 'Bible Study’s passage panel now lists recommended reading on the Bible book you’re in, first selections first, with a link to the full list.' },
    ],
  },
  {
    version: '1.4.2',
    date: '2026-11-11',
    title: 'Study notes stay in their column',
    changes: [
      { kind: 'fixed', text: 'The pinned study note in a study session no longer slides over the “Connected to” section below the study tools.' },
    ],
  },
  {
    version: '1.4.1',
    date: '2026-11-11',
    title: 'Roomier study sessions',
    changes: [
      { kind: 'fixed', text: 'In a study session, your note now fills the screen height and stays beside the study tools as you scroll, instead of leaving a large empty space in the right column.' },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-11-11',
    title: 'Your library beside the passage',
    changes: [
      { kind: 'new', text: 'Bible Study’s passage panel lists the books in your library on the Bible book you’re reading, matched by title, subject, or tag, plus broader commentaries and Testament surveys.' },
      { kind: 'new', text: 'Doctrine Checks that cite the passage now appear in the passage panel with their verdict.' },
      { kind: 'new', text: 'Browse the Library by subject, and see similar books on each book’s page.' },
      { kind: 'improved', text: 'Bible Study reopens the last passage you had open instead of always starting at John 3.' },
      { kind: 'improved', text: 'The CLZ import brings in book subjects as their own list, separate from your tags.' },
      { kind: 'improved', text: 'The passage panel also shows prayer requests, quotations, topics, and notes that cite the passage in their text.' },
      { kind: 'new', text: 'This What’s New page and a version number in the sidebar.' },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-10-18',
    title: 'Word study and passage sermons',
    changes: [
      { kind: 'new', text: 'Strong’s word study in the Bible reader, with a concordance, grammar notes, and a textual variants workspace.' },
      { kind: 'new', text: 'Right-click a tagged KJV word to look it up.' },
      { kind: 'new', text: 'Sermons for the passage from Charles Spurgeon and Andy Davis (Two Journeys).' },
      { kind: 'new', text: 'SermonAudio links with embedded playback.' },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-10-17',
    title: 'Study sessions and daily practice',
    changes: [
      { kind: 'new', text: 'Saved study sessions that keep your passage, notes, and sermon together.' },
      { kind: 'new', text: 'Passage connections, Reading Plans, Quotations, and a Prayer Journal with request import.' },
      { kind: 'new', text: 'Review & Memorize with spaced repetition, study reminders, and study packets.' },
      { kind: 'new', text: 'Attach Scripture to a note or insert verse text while you write.' },
      { kind: 'new', text: 'Import your library from CLZ, filling only blank fields on existing books.' },
      { kind: 'improved', text: 'Keyboard navigation, mobile note tools, and search that remembers where you were.' },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-09-19',
    title: 'Reading and richer notes',
    changes: [
      { kind: 'new', text: 'Upload PDF and EPUB books and read them in the app, with highlights and passage notes.' },
      { kind: 'new', text: 'Free book catalogs from Project Gutenberg and CCEL.' },
      { kind: 'new', text: 'Note history you can restore, and photo text capture for notes.' },
      { kind: 'new', text: 'Profile pictures.' },
      { kind: 'improved', text: 'Bible Study remembers your translation and comparison choices.' },
      { kind: 'fixed', text: 'ISBN lookup and cover images when adding library books.' },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-09-15',
    title: 'Berean Study Desk',
    changes: [
      { kind: 'new', text: 'My Library, Doctrine Check, and Bible Study with Notes brought together in one app.' },
      { kind: 'new', text: 'Eleven Bible translations, including NIV, NLT, and CSB.' },
      { kind: 'new', text: 'Settings synced to your account, plus public About, Privacy, and Terms pages.' },
    ],
  },
]

export const APP_VERSION = CHANGELOG[0].version
export const KIND_LABELS = { new: 'New', improved: 'Improved', fixed: 'Fixed' }

const seenKey = (userId) => `bsd:whats-new-seen:${userId}`

export function hasUnseenUpdate(storage, userId, version = APP_VERSION) {
  try { return storage.getItem(seenKey(userId)) !== version } catch { return false }
}

export function markUpdateSeen(storage, userId, version = APP_VERSION) {
  try { storage.setItem(seenKey(userId), version); return true } catch { return false }
}
