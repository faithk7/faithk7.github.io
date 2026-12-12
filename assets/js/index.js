const statusEl = document.querySelector('[data-status-loading]')

loadStatus()

async function loadStatus() {
    if (!statusEl) {
        console.warn('[status] Status element not found')
        return
    }
    try {
        statusEl.hidden = false
        const response = await fetch('https://k7y.space/status-quo/index.txt')
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`)
        }
        
        const s = await response.text()
        
        if (s.trim() !== '') {
            const [datetime, text] = s.split('\n')
            const date = relativeDate(new Date(datetime))

            if (date) {
                const textEl = document.querySelector('[data-status-text]')
                const datetimeEl = document.querySelector('[data-status-datetime]')
                
                if (textEl && datetimeEl) {
                    textEl.textContent = text
                    datetimeEl.textContent = `(${date})`
                } else {
                    console.warn('[status] Status text/datetime elements not found')
                }
            }
        }
        statusEl.removeAttribute('data-status-loading')
    } catch (e) {
        if (statusEl.parentNode) {
            statusEl.remove()
        }
        console.warn('[status] Failed to load status:', e.message)
    }
}

function relativeDate(date) {
    const now = new Date()
    const diff = now - date
    const hour = 1000 * 60 * 60
    const day = hour * 24
    const week = day * 7
    const month = day * 30
    const year = day * 365
    const rtf = new Intl.RelativeTimeFormat('en', { style: 'narrow' })

    if (diff < hour) {
        return rtf.format(-Math.floor(diff / 60000), 'minute')
    } else if (diff < day) {
        return rtf.format(-Math.floor(diff / hour), 'hour')
    } else if (diff < week) {
        return rtf.format(-Math.floor(diff / day), 'day')
    } else if (diff < month) {
        return rtf.format(-Math.floor(diff / week), 'week')
    } else if (diff < year) {
        return rtf.format(-Math.floor(diff / month), 'month')
    } else {
        return rtf.format(-Math.floor(diff / year), 'year')
    }
}

const quote = document.querySelector('[data-quote-text]')
const reloadBtn = document.querySelector('[data-quote-reload]')
if (quote && reloadBtn) {
    function getEmbeddedQuotes() {
        try {
            const script = document.getElementById('quotes-data')
            if (!script) return []
            const data = JSON.parse(script.textContent || '[]')
            return Array.isArray(data) ? data : []
        } catch (_) {
            return []
        }
    }

    const quotes = getEmbeddedQuotes()
    let lastIndex = quotes.findIndex(q => q.text.trim() === quote.textContent.trim())
    let remainingIndices = []

    function refillRemainingIndices() {
        remainingIndices = Array.from({ length: quotes.length }, (_, i) => i)
        for (let i = remainingIndices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
                ;[remainingIndices[i], remainingIndices[j]] = [remainingIndices[j], remainingIndices[i]]
        }
        if (
            quotes.length > 1 &&
            lastIndex !== -1 &&
            remainingIndices[remainingIndices.length - 1] === lastIndex
        ) {
            const swapWith = remainingIndices.length - 2
            if (swapWith >= 0) {
                ;[remainingIndices[remainingIndices.length - 1], remainingIndices[swapWith]] = [
                    remainingIndices[swapWith],
                    remainingIndices[remainingIndices.length - 1]
                ]
            }
        }
    }

    function pickRandomIndex() {
        if (!quotes.length) return -1
        if (remainingIndices.length === 0) refillRemainingIndices()
        const idx = remainingIndices.pop()
        lastIndex = idx
        return idx
    }

    refillRemainingIndices()
    remainingIndices = remainingIndices.filter(i => i !== lastIndex)
    reloadBtn.hidden = quotes.length < 2

    reloadBtn.addEventListener('click', () => {
        if (quotes.length < 2) return
        if (!quote.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            quote.textContent = quotes[pickRandomIndex()].text
            return
        }

        quote.getAnimations().forEach(animation => animation.cancel())
        reloadBtn.animate({ transform: ['rotate(0)', 'rotate(1turn)'] }, {
            duration: 480, easing: 'cubic-bezier(0.4, 0, 0.2, 1)'
        })
        const exit = quote.animate({ opacity: [1, 0] }, { duration: 120, easing: 'ease-in', fill: 'forwards' })
        exit.onfinish = () => {
            exit.cancel()
            quote.textContent = quotes[pickRandomIndex()].text
            quote.animate({ opacity: [0, 1], transform: ['translateY(4px)', 'none'] }, {
                duration: 240, easing: 'ease-out'
            })
        }
    })
}
