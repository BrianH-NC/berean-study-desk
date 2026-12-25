// Reads a study PDF in the browser into the per-page text items studyImport.js parses:
// { width, height, items: [{ str, font, size, x, y, w }] }, with y the baseline measured from the
// top of the page and font the PDF's own font name (e.g. "Merriweather-Italic").
export async function readStudyPdfPages(source, { onProgress = () => {}, signal } = {}) {
  const pdf = await import('pdfjs-dist'), workerUrl = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdf.GlobalWorkerOptions.workerSrc = workerUrl.default
  const data = source instanceof ArrayBuffer ? source : await source.arrayBuffer()
  const task = pdf.getDocument({ data: new Uint8Array(data.slice(0)), isEvalSupported: false })
  const cancel = () => { void task.destroy() }
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const doc = await task.promise
    if (doc.numPages > 400) throw new Error('This PDF has more than 400 pages.')
    const pages = []
    for (let n = 1; n <= doc.numPages; n++) {
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
      onProgress(`Reading page ${n} of ${doc.numPages}…`)
      const page = await doc.getPage(n)
      const view = page.getViewport({ scale: 1 })
      const content = await page.getTextContent()
      // Font objects (with their real names) are loaded once the page's operators are read.
      await page.getOperatorList()
      const names = new Map()
      const fontName = id => {
        if (!names.has(id)) { let name = ''; try { const f = page.commonObjs.get(id); name = f?.name || f?.loadedName || '' } catch { name = '' } names.set(id, String(name || content.styles?.[id]?.fontFamily || '').replace(/^[A-Z]{6}\+/, '')) }
        return names.get(id)
      }
      const items = content.items.filter(it => it.str && it.str.trim()).map(it => {
        const [a, b, , , e, f] = pdf.Util.transform(view.transform, it.transform)
        const size = Math.hypot(a, b)
        return { str: it.str, font: fontName(it.fontName), size: Math.round(size * 100) / 100, x: Math.round(e * 10) / 10, y: Math.round(f * 10) / 10, w: Math.round(it.width * 10) / 10 }
      })
      pages.push({ width: view.width, height: view.height, items })
      page.cleanup()
    }
    return pages
  } finally {
    signal?.removeEventListener('abort', cancel)
    await task.destroy().catch(() => {})
  }
}

// Which edition a PDF is, from its page shape (half-letter portrait reads; letter landscape is imposed)
// or its file name.
export function editionOf(name = '', firstPage) {
  if (/booklet|imposed|printing/i.test(name)) return 'booklet'
  if (/reading/i.test(name)) return 'reading'
  if (firstPage && firstPage.width > firstPage.height) return 'booklet'
  return 'reading'
}
