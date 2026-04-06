import { BookData } from '@/domain/types'

const MONTH_NAMES = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

const PADDING = 40
const BOOK_ROW_HEIGHT = 70
const HEADER_HEIGHT = 100
const FOOTER_HEIGHT = 60
const CANVAS_WIDTH = 600
const COVER_SIZE = 50
const STAR = '★'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export async function generateMonthImage(
  books: BookData[],
  month: number,
  year: number
): Promise<Blob> {
  const canvasHeight = HEADER_HEIGHT + books.length * BOOK_ROW_HEIGHT + FOOTER_HEIGHT + PADDING
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_WIDTH
  canvas.height = canvasHeight
  const ctx = canvas.getContext('2d')!

  // Background
  ctx.fillStyle = '#FFF5F5'
  ctx.fillRect(0, 0, CANVAS_WIDTH, canvasHeight)

  // Header
  ctx.fillStyle = '#894e58'
  ctx.font = 'bold 28px Inter, sans-serif'
  ctx.fillText(`${MONTH_NAMES[month - 1]} ${year}`, PADDING, PADDING + 32)

  ctx.fillStyle = '#894e58'
  ctx.globalAlpha = 0.6
  ctx.font = '14px Inter, sans-serif'
  ctx.fillText(`${books.length} ${pluralizeBooks(books.length)}`, PADDING, PADDING + 56)
  ctx.globalAlpha = 1

  // Line
  ctx.strokeStyle = '#894e58'
  ctx.globalAlpha = 0.15
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(PADDING, HEADER_HEIGHT)
  ctx.lineTo(CANVAS_WIDTH - PADDING, HEADER_HEIGHT)
  ctx.stroke()
  ctx.globalAlpha = 1

  // Books
  const coverCache = new Map<string, HTMLImageElement>()

  for (let i = 0; i < books.length; i++) {
    const book = books[i]
    const y = HEADER_HEIGHT + i * BOOK_ROW_HEIGHT + 12

    // Cover
    if (book.coverUrl) {
      try {
        let img = coverCache.get(book.coverUrl)
        if (!img) {
          img = await loadImage(book.coverUrl)
          coverCache.set(book.coverUrl, img)
        }
        ctx.save()
        roundRect(ctx, PADDING, y, COVER_SIZE * 0.7, COVER_SIZE, 4)
        ctx.clip()
        ctx.drawImage(img, PADDING, y, COVER_SIZE * 0.7, COVER_SIZE)
        ctx.restore()
      } catch {
        drawPlaceholder(ctx, PADDING, y)
      }
    } else {
      drawPlaceholder(ctx, PADDING, y)
    }

    const textX = PADDING + COVER_SIZE * 0.7 + 14

    // Title
    ctx.fillStyle = '#1C1B1F'
    ctx.font = 'bold 15px Inter, sans-serif'
    const titleMaxWidth = CANVAS_WIDTH - textX - PADDING - 50
    ctx.fillText(truncate(book.title, ctx, titleMaxWidth), textX, y + 22)

    // Author
    if (book.author) {
      ctx.fillStyle = '#6B6B6B'
      ctx.font = '13px Inter, sans-serif'
      ctx.fillText(truncate(book.author, ctx, titleMaxWidth), textX, y + 40)
    }

    // Rating
    if (book.rating) {
      ctx.fillStyle = '#894e58'
      ctx.font = '13px Inter, sans-serif'
      ctx.fillText(`${STAR} ${book.rating}/10`, CANVAS_WIDTH - PADDING - 50, y + 30)
    }

    // Divider
    if (i < books.length - 1) {
      ctx.strokeStyle = '#894e58'
      ctx.globalAlpha = 0.07
      ctx.beginPath()
      ctx.moveTo(textX, y + BOOK_ROW_HEIGHT - 4)
      ctx.lineTo(CANVAS_WIDTH - PADDING, y + BOOK_ROW_HEIGHT - 4)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }

  // Footer
  const footerY = HEADER_HEIGHT + books.length * BOOK_ROW_HEIGHT + 20
  ctx.fillStyle = '#894e58'
  ctx.globalAlpha = 0.3
  ctx.font = '12px Inter, sans-serif'
  ctx.fillText('talbina', CANVAS_WIDTH - PADDING - ctx.measureText('talbina').width, footerY + 20)
  ctx.globalAlpha = 1

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), 'image/png')
  })
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#F0E0E3'
  roundRect(ctx, x, y, COVER_SIZE * 0.7, COVER_SIZE, 4)
  ctx.fill()
  ctx.fillStyle = '#894e58'
  ctx.globalAlpha = 0.4
  ctx.font = '20px Inter, sans-serif'
  ctx.fillText('📖', x + 6, y + 33)
  ctx.globalAlpha = 1
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function truncate(text: string, ctx: CanvasRenderingContext2D, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 0 && ctx.measureText(t + '…').width > maxWidth) {
    t = t.slice(0, -1)
  }
  return t + '…'
}

function pluralizeBooks(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return 'книга'
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) return 'книги'
  return 'книг'
}

export async function shareMonthImage(books: BookData[], month: number, year: number) {
  const blob = await generateMonthImage(books, month, year)
  const file = new File([blob], `talbina-${year}-${month}.png`, { type: 'image/png' })

  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({
      files: [file],
      title: `${MONTH_NAMES[month - 1]} ${year}`,
    })
  } else {
    // Fallback: download
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
  }
}
