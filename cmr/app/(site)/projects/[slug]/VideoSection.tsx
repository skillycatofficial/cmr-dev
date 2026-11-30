'use client'

import { useRef, useState } from 'react'

interface VideoSectionProps {
  video: string
  name: string
}

// Returns the YouTube video id for watch/short/youtu.be/embed links, otherwise null
function getYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  return m ? m[1] : null
}

function PlayOverlay({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="group absolute inset-0 z-10 flex items-center justify-center bg-brand-charcoal/30 hover:bg-brand-charcoal/45 transition-colors duration-300"
    >
      <span className="flex items-center justify-center w-20 h-20 md:w-24 md:h-24 rounded-full border border-white/70 bg-white/10 backdrop-blur-sm group-hover:bg-brand-gold group-hover:border-brand-gold group-hover:scale-105 transition-all duration-300">
        <svg className="w-8 h-8 md:w-9 md:h-9 text-white ml-1" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5.14v13.72a1 1 0 001.52.86l11-6.86a1 1 0 000-1.72l-11-6.86A1 1 0 008 5.14z" />
        </svg>
      </span>
    </button>
  )
}

export default function VideoSection({ video, name }: VideoSectionProps) {
  const youtubeId = getYouTubeId(video)
  const [started, setStarted] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  const start = () => {
    setStarted(true)
    // For file videos, start playback right away (inside the click gesture)
    videoRef.current?.play().catch(() => {})
  }

  return (
    <section id="video" className="bg-white py-16 md:py-20 border-t border-brand-gray/30 scroll-mt-[130px]">
      <div className="px-section">
        <p className="font-body text-brand-gold text-label tracking-[0.3em] uppercase mb-3">Video</p>
        <h2
          className="font-display font-bold text-brand-charcoal mb-10"
          style={{ fontSize: 'clamp(24px, 3vw, 36px)', letterSpacing: '-0.015em' }}
        >
          Video Walkthrough
        </h2>

        <div className="relative w-full aspect-video bg-brand-charcoal overflow-hidden border border-brand-gray/40">
          {youtubeId ? (
            started ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&autoplay=1`}
                title={`${name} video walkthrough`}
                allow="autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`}
                  alt={`${name} video thumbnail`}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <PlayOverlay label={`Play ${name} video walkthrough`} onClick={start} />
              </>
            )
          ) : (
            <>
              <video
                ref={videoRef}
                src={`${video}#t=0.5`}
                controls={started}
                playsInline
                preload="metadata"
                aria-label={`${name} video walkthrough`}
                onEnded={() => setStarted(false)}
                className="absolute inset-0 w-full h-full object-cover"
              />
              {!started && <PlayOverlay label={`Play ${name} video walkthrough`} onClick={start} />}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
