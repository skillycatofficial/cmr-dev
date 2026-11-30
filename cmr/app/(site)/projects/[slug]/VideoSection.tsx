interface VideoSectionProps {
  video: string
  name: string
}

// Returns a YouTube embed URL for watch/short/youtu.be links, otherwise null
function getYouTubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0` : null
}

export default function VideoSection({ video, name }: VideoSectionProps) {
  const embed = getYouTubeEmbed(video)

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
          {embed ? (
            <iframe
              src={embed}
              title={`${name} video walkthrough`}
              loading="lazy"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              className="absolute inset-0 w-full h-full"
            />
          ) : (
            <video
              src={`${video}#t=0.5`}
              controls
              playsInline
              preload="metadata"
              aria-label={`${name} video walkthrough`}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
        </div>
      </div>
    </section>
  )
}
