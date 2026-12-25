// Reads a study PDF in the browser for studyImport.js:
// pages as { width, height, items: [{ str, font, size, x, y, w }], drawings: [{ x0, y0, x1, y1, curved }] },
// with y measured from the top of the page (text y is the baseline) and font the PDF's own font name.
// The open document can also render regions of its pages to PNG data URLs, which is how a study's
// illustrations (drawn as vector graphics in the PDF) come into the reader.

const multiply = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

// Bounding boxes of the page's vector drawing, in top-left page coordinates.
export function drawingsFromOperators(pdf, ops, viewTransform) {
  const OPS = pdf.OPS
  const out = []
  let ctm = [1, 0, 0, 1, 0, 0]
  const stack = []
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], args = ops.argsArray[i]
    if (fn === OPS.save) stack.push(ctm)
    else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0]
    else if (fn === OPS.transform && args) ctm = multiply(ctm, args)
    else if (fn === OPS.constructPath && args) {
      const minMax = args[2], data = args[1]?.[0]
      if (!minMax || minMax.length < 4 || !Number.isFinite(minMax[0])) continue
      const m = multiply(viewTransform, ctm)
      const corners = [apply(m, minMax[0], minMax[1]), apply(m, minMax[2], minMax[3]), apply(m, minMax[0], minMax[3]), apply(m, minMax[2], minMax[1])]
      const xs = corners.map(c => c[0]), ys = corners.map(c => c[1])
      // Path data starts each segment with its operator: 0 move, 1 line, 2 curve, 3 quadratic, 4 close.
      let curved = false
      if (data && data.length) for (let k = 0; k < data.length;) { const op = data[k]; if (op === 2 || op === 3) { curved = true; break } k += op === 0 || op === 1 ? 3 : op === 2 ? 7 : op === 3 ? 5 : 1 }
      out.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), curved })
    }
  }
  return out
}

export async function openStudyPdf(source, { onProgress = () => {}, signal } = {}) {
  const pdf = await import('pdfjs-dist'), workerUrl = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdf.GlobalWorkerOptions.workerSrc = workerUrl.default
  const data = source instanceof ArrayBuffer ? source : await source.arrayBuffer()
  const task = pdf.getDocument({ data: new Uint8Array(data.slice(0)), isEvalSupported: false })
  const cancel = () => { void task.destroy() }
  signal?.addEventListener('abort', cancel, { once: true })
  const doc = await task.promise
  if (doc.numPages > 400) { await task.destroy(); throw new Error('This PDF has more than 400 pages.') }
  const pages = []
  for (let n = 1; n <= doc.numPages; n++) {
    if (signal?.aborted) { await task.destroy(); throw new DOMException('Cancelled', 'AbortError') }
    onProgress(`Reading page ${n} of ${doc.numPages}…`)
    const page = await doc.getPage(n)
    const view = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()
    // Font objects (with their real names) are loaded once the page's operators are read.
    const ops = await page.getOperatorList()
    const names = new Map()
    const fontName = id => {
      if (!names.has(id)) { let name = ''; try { const f = page.commonObjs.get(id); name = f?.name || f?.loadedName || '' } catch { name = '' } names.set(id, String(name || content.styles?.[id]?.fontFamily || '').replace(/^[A-Z]{6}\+/, '')) }
      return names.get(id)
    }
    const items = content.items.filter(it => it.str && it.str.trim()).map(it => {
      const [a, b, , , e, f] = pdf.Util.transform(view.transform, it.transform)
      return { str: it.str, font: fontName(it.fontName), size: Math.round(Math.hypot(a, b) * 100) / 100, x: Math.round(e * 10) / 10, y: Math.round(f * 10) / 10, w: Math.round(it.width * 10) / 10 }
    })
    let drawings = []
    try { drawings = drawingsFromOperators(pdf, ops, view.transform) } catch { drawings = [] }
    pages.push({ width: view.width, height: view.height, items, drawings })
    page.cleanup()
  }
  // Renders regions ({ page (0-based), x0, y0, x1, y1 } in points) to PNG data URLs, a page at a time.
  async function renderRegions(regions, { scale = 2, onProgress: progress = () => {} } = {}) {
    const out = new Array(regions.length).fill(null)
    const byPage = new Map()
    regions.forEach((r, i) => { if (!byPage.has(r.page)) byPage.set(r.page, []); byPage.get(r.page).push(i) })
    let done = 0
    for (const [p, list] of byPage) {
      progress(`Copying illustrations (${Math.min(done + 1, regions.length)} of ${regions.length})…`)
      const page = await doc.getPage(p + 1)
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
      try {
        await page.render({ canvasContext: ctx, viewport }).promise
        for (const i of list) {
          const r = regions[i]
          const sx = Math.max(0, Math.floor(r.x0 * scale)), sy = Math.max(0, Math.floor(r.y0 * scale))
          const sw = Math.min(canvas.width - sx, Math.ceil((r.x1 - r.x0) * scale)), sh = Math.min(canvas.height - sy, Math.ceil((r.y1 - r.y0) * scale))
          if (sw < 4 || sh < 4) continue
          const crop = document.createElement('canvas'); crop.width = sw; crop.height = sh
          crop.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh)
          out[i] = { src: crop.toDataURL('image/png'), width: Math.round(r.x1 - r.x0), height: Math.round(r.y1 - r.y0) }
          crop.width = crop.height = 0
          done++
        }
      } finally { canvas.width = canvas.height = 0; page.cleanup() }
    }
    return out
  }
  return {
    pages, renderRegions,
    close: async () => { signal?.removeEventListener('abort', cancel); await task.destroy().catch(() => {}) },
  }
}

export async function readStudyPdfPages(source, options) {
  const opened = await openStudyPdf(source, options)
  try { return opened.pages } finally { await opened.close() }
}

// Which edition a PDF is, from its page shape (half-letter portrait reads; letter landscape is imposed)
// or its file name.
export function editionOf(name = '', firstPage) {
  if (/booklet|imposed|printing/i.test(name)) return 'booklet'
  if (/reading/i.test(name)) return 'reading'
  if (firstPage && firstPage.width > firstPage.height) return 'booklet'
  return 'reading'
}
