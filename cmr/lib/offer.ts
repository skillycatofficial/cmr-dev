/**
 * Site-wide offer / announcement popup ("Our Ongoing Projects").
 *
 * Edit this object to change what the popup shows. To show the popup again to
 * visitors who already closed it, change `id` (e.g. bump the suffix).
 */
export type OfferProject = {
  location: string
  /** e.g. "75 Villas · Ongoing" */
  meta?: string
  /** One or more price lines. */
  prices: string[]
  /** Spans the full width of the grid. */
  featured?: boolean
}

export type OfferConfig = {
  /** Set false to switch the popup off everywhere (CTA triggers too). */
  enabled: boolean
  /** Unique per campaign — dismissal is remembered against this id. */
  id: string
  title: string
  subtitle: string
  badge?: string
  image: { src: string; alt: string }
  projects: OfferProject[]
  phone: { display: string; tel: string }
  secondaryCta?: { label: string; href: string }
  /** Auto-open delay in ms. Set to null to only open from CTAs. */
  autoOpenDelayMs: number | null
  /** Once the popup has shown, wait this many hours before auto-showing it again (on any page). */
  reshowAfterHours: number
  /** ISO date (YYYY-MM-DD). The popup stops showing after this day. */
  expiresOn?: string
}

export const offer: OfferConfig = {
  enabled: true,
  id: 'ongoing-projects-2026-12',
  title: 'No. 1 Villa Promoter in Kerala',
  subtitle: 'Our Ongoing Projects',
  badge: 'Fully Furnished',
  image: {
    src: '/images/home/cmr-developers-luxury-villa-community-kerala.webp',
    alt: 'Families in a CMR Developers villa community at sunset',
  },
  projects: [
    { location: 'Karuvanchal', prices: ['₹25 – 40 Lakh'] },
    {
      location: 'Talipparamba – Cheravakku',
      meta: 'Ready to Move',
      prices: ['Villa ₹35 Lakh', 'Apartments ₹25 – 30 Lakh'],
    },
    { location: 'Kanjirangad', prices: ['₹60 Lakh – ₹1.45 Cr'] },
    { location: 'Pilathara', meta: '75 Villas · Ongoing', prices: ['₹55 Lakh onwards'] },
    {
      location: 'Kannur – Chala Bypass',
      meta: '4 Projects · 110+ Villas',
      prices: ['₹60 Lakh – ₹1.50 Cr'],
      featured: true,
    },
    { location: 'Kozhikode – Ramanattukara', meta: '75 Villas · Ongoing', prices: ['₹75 Lakh onwards'] },
    { location: 'Kochi – Angamaly', meta: '72 Villas · Ongoing', prices: ['₹55 Lakh – ₹1.50 Cr'] },
    { location: 'Kochi – Mulanthuruthy', meta: '35 Villas · Ongoing', prices: ['₹60 Lakh – ₹1.50 Cr'] },
    { location: 'Kottayam – Changanassery', meta: '30 Villas · Ongoing', prices: ['₹55 Lakh – ₹1 Cr'] },
  ],
  phone: { display: '9206 83 83 83', tel: '+919206838383' },
  secondaryCta: { label: 'View All Projects', href: '/projects' },
  autoOpenDelayMs: 8000,
  reshowAfterHours: 24,
}

/** Event name used to open the popup from anywhere on the client. */
export const OPEN_OFFER_EVENT = 'cmr:open-offer'

/** Call from any client component to open the popup. */
export function openOfferPopup() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OPEN_OFFER_EVENT))
}
