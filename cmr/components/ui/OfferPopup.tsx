'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import type Lenis from 'lenis'
import { offer, OPEN_OFFER_EVENT } from '@/lib/offer'

const STORAGE_KEY = 'cmr-offer-seen'
const EASE = [0.25, 0.46, 0.45, 0.94] as const

function getLenis() {
  return (window as typeof window & { lenis?: Lenis }).lenis
}

/**
 * True while the visitor is still inside the quiet period after this offer was
 * last shown to them. A new offer `id` ignores the old record, so it shows
 * straight away.
 */
function wasRecentlyShown() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const { id, at } = JSON.parse(raw) as { id?: string; at?: number }
    if (id !== offer.id || typeof at !== 'number') return false
    return Date.now() - at < offer.reshowAfterHours * 60 * 60 * 1000
  } catch {
    return false
  }
}

function rememberShown() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: offer.id, at: Date.now() }))
  } catch {
    /* storage blocked — popup may show again next visit, which is fine */
  }
}

function isExpired() {
  if (!offer.expiresOn) return false
  return new Date() > new Date(`${offer.expiresOn}T23:59:59`)
}

/**
 * Site-wide offer popup.
 *
 * Opens automatically once per offer id (after `autoOpenDelayMs`), and can be
 * opened any time by:
 *  - calling `openOfferPopup()` from `@/lib/offer` in a client component, or
 *  - adding `data-open-offer` to any button/link (works in server components).
 */
export default function OfferPopup() {
  const [open, setOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const lastFocused = useRef<HTMLElement | null>(null)

  const active = offer.enabled && !isExpired()

  const show = useCallback(() => {
    lastFocused.current = document.activeElement as HTMLElement | null
    rememberShown()
    setOpen(true)
  }, [])

  const close = useCallback(() => {
    setOpen(false)
  }, [])

  // Auto-open at most once per `reshowAfterHours`, on whichever page the visitor is on.
  useEffect(() => {
    if (!active) return
    // `?offer` in the URL forces the popup open (handy for previews and links).
    if (new URLSearchParams(window.location.search).has('offer')) {
      const t = window.setTimeout(show, 600)
      return () => window.clearTimeout(t)
    }
    if (offer.autoOpenDelayMs == null || wasRecentlyShown()) return
    const t = window.setTimeout(show, offer.autoOpenDelayMs)
    return () => window.clearTimeout(t)
  }, [active, show])

  // Manual triggers: custom event + [data-open-offer] click delegation.
  useEffect(() => {
    if (!active) return
    const onEvent = () => show()
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest('[data-open-offer]')
      if (!el) return
      e.preventDefault()
      show()
    }
    window.addEventListener(OPEN_OFFER_EVENT, onEvent)
    document.addEventListener('click', onClick)
    return () => {
      window.removeEventListener(OPEN_OFFER_EVENT, onEvent)
      document.removeEventListener('click', onClick)
    }
  }, [active, show])

  // Scroll lock, Escape to close, focus trap, focus restore.
  useEffect(() => {
    if (!open) return
    const lenis = getLenis()
    lenis?.stop()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])',
      )
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      lenis?.start()
      lastFocused.current?.focus?.()
    }
  }, [open, close])

  if (!active) return null

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="offer-popup"
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-3 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          {/* Backdrop — intentionally not clickable: the popup only closes via its ✕ button */}
          <div aria-hidden className="absolute inset-0 bg-brand-charcoal/70 backdrop-blur-sm" />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="offer-popup-title"
            data-lenis-prevent
            className="relative w-full max-w-[1080px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain bg-brand-green text-brand-ivory lg:grid lg:grid-cols-[400px_1fr] lg:overflow-hidden"
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <button
              ref={closeBtnRef}
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute top-2 right-2 lg:top-4 lg:right-4 z-20 w-9 h-9 flex items-center justify-center rounded-full bg-brand-charcoal/30 backdrop-blur-md text-brand-ivory hover:bg-brand-gold hover:text-brand-charcoal transition-colors duration-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-brand-gold"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>

            {/* ── Image panel (top banner on mobile, left column on desktop) ── */}
            <aside className="relative overflow-hidden min-h-[150px] sm:min-h-[240px] lg:min-h-0 flex flex-col justify-end">
              <motion.div
                className="absolute inset-0"
                initial={{ scale: 1.12 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.8, ease: EASE }}
              >
                <Image
                  src={offer.image.src}
                  alt={offer.image.alt}
                  fill
                  priority
                  sizes="(min-width: 1024px) 400px, 100vw"
                  className="object-cover object-[50%_70%]"
                />
              </motion.div>
              <div className="absolute inset-0 bg-brand-green/25" />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-green from-[8%] via-brand-green/80 via-[55%] to-transparent" />

              <motion.div
                className="relative px-5 pb-3 pt-16 sm:px-8 sm:pb-7 sm:pt-14 lg:px-9 lg:pb-9"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
              >
                <div className="flex items-center gap-3">
                  <span className="h-px w-6 sm:w-8 bg-brand-gold" aria-hidden />
                  <p className="font-body text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-brand-gold">
                    {offer.subtitle}
                  </p>
                </div>
                <h2
                  id="offer-popup-title"
                  className="mt-1.5 sm:mt-3 font-display text-[22px] sm:text-[34px] lg:text-[36px] leading-[1.06] tracking-[-0.02em] max-w-[14ch]"
                >
                  {offer.title}
                </h2>
                {offer.badge && (
                  <p className="mt-2 sm:mt-4 inline-flex items-center gap-2 font-body text-[10px] sm:text-[11px] tracking-[0.18em] uppercase text-brand-ivory/85">
                    <span className="w-1.5 h-1.5 rotate-45 bg-brand-gold" aria-hidden />
                    {offer.badge}
                  </p>
                )}

                {/* Desktop CTA lives in the image panel */}
                <div className="hidden lg:block mt-10 pt-8 border-t border-brand-ivory/15">
                  <CallBlock onNavigate={close} />
                </div>
              </motion.div>
            </aside>

            {/* ── Project list ── */}
            <section className="lg:flex lg:flex-col lg:max-h-[calc(100dvh-3rem)]">
              <div className="hidden lg:flex items-end justify-between px-10 pt-9 pb-4">
                <p className="font-body text-[11px] tracking-[0.22em] uppercase text-brand-ivory/50">
                  Location
                </p>
                <p className="font-body text-[11px] tracking-[0.22em] uppercase text-brand-ivory/50 pr-12">
                  Starting Price
                </p>
              </div>

              <motion.ul
                className="px-5 sm:px-8 lg:px-10 lg:pb-8 lg:overflow-y-auto"
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.04, delayChildren: 0.25 } } }}
              >
                {offer.projects.map((p) => (
                  <motion.li
                    key={p.location}
                    variants={{
                      hidden: { opacity: 0, y: 10 },
                      show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
                    }}
                    className={`group relative flex items-center justify-between gap-3 sm:gap-4 border-b border-brand-ivory/10 py-2 sm:py-3.5 lg:py-[11px] ${
                      p.featured
                        ? 'my-1 sm:my-1.5 border-b-0 bg-brand-gold/[0.12] -mx-3 px-3 sm:-mx-4 sm:px-4 ring-1 ring-inset ring-brand-gold/40'
                        : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <h3 className="font-display text-[14px] sm:text-[17px] lg:text-[18px] leading-tight tracking-[-0.01em] text-brand-ivory group-hover:text-brand-gold transition-colors duration-300">
                        {p.location}
                        {p.featured && (
                          <span className="ml-1.5 sm:ml-2 align-middle inline-block bg-brand-gold text-brand-charcoal font-body text-[8px] sm:text-[9px] tracking-[0.16em] uppercase px-1 sm:px-1.5 py-px sm:py-0.5">
                            Hot
                          </span>
                        )}
                      </h3>
                      {p.meta && (
                        <p className="mt-0.5 sm:mt-1 font-body text-[9px] sm:text-[11px] tracking-[0.12em] sm:tracking-[0.14em] uppercase text-brand-ivory/45">
                          {p.meta}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      {p.prices.map((price) => (
                        <p
                          key={price}
                          className={`font-body font-medium tabular-nums text-brand-gold whitespace-nowrap ${
                            p.prices.length > 1 ? 'text-[11px] sm:text-[13px] leading-[1.45] sm:leading-[1.6]' : 'text-[12.5px] sm:text-[15px]'
                          }`}
                        >
                          {price}
                        </p>
                      ))}
                    </div>
                  </motion.li>
                ))}
              </motion.ul>

              {/* Mobile / tablet CTA */}
              <div className="lg:hidden sticky bottom-0 mt-1 sm:mt-2 px-5 sm:px-8 py-3 sm:py-4 bg-brand-green border-t border-brand-ivory/10">
                <CallBlock onNavigate={close} compact />
              </div>
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function CallBlock({ onNavigate, compact = false }: { onNavigate: () => void; compact?: boolean }) {
  return (
    <div className={compact ? 'flex items-center gap-3' : ''}>
      <a href={`tel:${offer.phone.tel}`} className={`group block ${compact ? 'flex-1 min-w-0' : ''}`}>
        <span className="block font-body text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-brand-ivory/55">
          Call for site visit
        </span>
        <span
          className={`block font-display tracking-[0.02em] text-brand-ivory group-hover:text-brand-gold transition-colors duration-300 ${
            compact ? 'text-[19px] sm:text-[24px]' : 'text-[34px] mt-1.5'
          }`}
        >
          {offer.phone.display}
        </span>
      </a>
      <div className={compact ? 'flex gap-2 shrink-0' : 'mt-6 flex gap-3'}>
        <a
          href={`tel:${offer.phone.tel}`}
          className={`inline-flex items-center justify-center gap-2 bg-brand-gold text-brand-charcoal font-body uppercase tracking-[0.12em] hover:bg-brand-ivory transition-colors duration-300 ${
            compact ? 'h-11 px-4 text-[11px]' : 'h-12 px-4 text-[11.5px] flex-1 whitespace-nowrap'
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
          </svg>
          Call Now
        </a>
        {offer.secondaryCta && (
          <Link
            href={offer.secondaryCta.href}
            onClick={onNavigate}
            className={`inline-flex items-center justify-center border border-brand-ivory/30 font-body uppercase tracking-[0.12em] hover:border-brand-gold hover:text-brand-gold transition-colors duration-300 ${
              compact ? 'hidden sm:inline-flex h-11 px-4 text-[11px]' : 'h-12 px-4 text-[11.5px] flex-1 whitespace-nowrap'
            }`}
          >
            {compact ? 'All Projects' : offer.secondaryCta.label}
          </Link>
        )}
      </div>
    </div>
  )
}
