import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../firebase'
import type { Concert, Venue } from '../types'
import { TAIWAN_PATHS } from '../constants/taiwanPaths'
import { useTranslation } from '../utils/i18n.tsx'
import {
  computeWrapped2026Stats,
  DEMO_2026_CONCERTS,
  WRAPPED_POSTER_THEMES,
  renderWrappedPosterCanvas,
  type WrappedWindowStatus,
} from '../utils/wrapped2026'
import {
  CloseIcon,
  MusicIcon,
  SparklesIcon,
  DownloadIcon,
  TicketIcon,
  PlusIcon,
  PlayIcon,
  TrophyIcon,
  PinIcon,
  CalendarIcon,
  RefreshIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowRightIcon,
} from './SvgIcon'
import './Wrapped2026Modal.css'

interface Wrapped2026ModalProps {
  isOpen: boolean
  onClose: () => void
  concerts: Concert[]
  venues: Venue[]
  user?: { nickname: string; email?: string; avatarUrl?: string; spotifyUrl?: string } | null
  windowStatus: WrappedWindowStatus
  onPlaySpotifyTrack?: (url: string) => void
  onOpenAddConcert?: () => void
  onShowToast?: (message: string, type?: 'success' | 'error' | 'info') => void
}

type SlideId =
  | 'intro'
  | 'numbers'
  | 'artists'
  | 'map'
  | 'rhythm'
  | 'memories'
  | 'persona'
  | 'summary'

const SLIDE_DURATION_MS = 6500

const MAINLAND_PATHS = Object.entries(TAIWAN_PATHS).filter(
  ([key]) => key !== 'Kinmen' && key !== 'Lienchiang'
)

const MONTH_LABELS_ZH = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
const MONTH_LABELS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function useCountUp(target: number, active: boolean, durationMs = 750) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!active) {
      setValue(0)
      return
    }
    if (target <= 0) {
      setValue(0)
      return
    }
    let rafId = 0
    const startTime = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(target * eased))
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [target, active, durationMs])

  return value
}

export function Wrapped2026Modal({
  isOpen,
  onClose,
  concerts,
  venues,
  user,
  windowStatus,
  onPlaySpotifyTrack,
  onOpenAddConcert,
  onShowToast,
}: Wrapped2026ModalProps) {
  const { lang } = useTranslation()
  const isZh = lang === 'zh-TW'

  const [isDemoMode, setIsDemoMode] = useState(false)
  const [slideIndex, setSlideIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [progressPct, setProgressPct] = useState(0)
  const [posterThemeIdx, setPosterThemeIdx] = useState(0)
  const [isExporting, setIsExporting] = useState(false)
  const [reviews2026, setReviews2026] = useState<{ likes: number; date?: string; createdAt?: string }[]>([])

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null)
  const elapsedRef = useRef(0)

  // Fetch user's 2026 community reviews (if logged in with nickname)
  useEffect(() => {
    if (!isOpen || !user?.nickname?.trim()) {
      setReviews2026([])
      return
    }
    let cancelled = false
    const loadReviews = async () => {
      try {
        const q = query(collection(db, 'reviews'), where('author', '==', user.nickname.trim()))
        const snap = await getDocs(q)
        if (cancelled) return
        const list: { likes: number; date?: string; createdAt?: string }[] = []
        snap.forEach((docSnap) => {
          const d = docSnap.data()
          list.push({
            likes: typeof d.likes === 'number' ? d.likes : 0,
            date: d.date,
            createdAt: d.createdAt,
          })
        })
        setReviews2026(list)
      } catch (err) {
        console.warn('[Wrapped2026] Could not load user reviews:', err)
      }
    }
    loadReviews()
    return () => {
      cancelled = true
    }
  }, [isOpen, user?.nickname])

  // Reset state whenever opened
  useEffect(() => {
    if (isOpen) {
      setSlideIndex(0)
      setIsPaused(false)
      setIsDemoMode(false)
      setProgressPct(0)
      elapsedRef.current = 0
    }
  }, [isOpen])

  const effectiveConcerts = useMemo(
    () => (isDemoMode ? DEMO_2026_CONCERTS : concerts),
    [isDemoMode, concerts]
  )

  const stats = useMemo(
    () => computeWrapped2026Stats(effectiveConcerts, venues, isDemoMode ? [{ likes: 18, date: '2026-07-19' }] : reviews2026, user?.spotifyUrl),
    [effectiveConcerts, venues, isDemoMode, reviews2026, user?.spotifyUrl]
  )

  const hasData = stats.totalConcerts > 0

  const slides: SlideId[] = useMemo(() => {
    if (!hasData) return []
    const list: SlideId[] = ['intro', 'numbers', 'artists', 'map', 'rhythm']
    if (stats.totalNotesChars > 0 || stats.photoSamples.length > 0 || stats.reviewLikes2026 > 0) {
      list.push('memories')
    }
    list.push('persona', 'summary')
    return list
  }, [hasData, stats.totalNotesChars, stats.photoSamples.length, stats.reviewLikes2026])

  const currentSlide: SlideId | 'empty' = hasData
    ? slides[Math.min(slideIndex, Math.max(0, slides.length - 1))] || 'intro'
    : 'empty'

  const goNext = useCallback(() => {
    if (!hasData) return
    setSlideIndex((prev) => {
      if (prev < slides.length - 1) {
        elapsedRef.current = 0
        setProgressPct(0)
        return prev + 1
      }
      return prev
    })
  }, [hasData, slides.length])

  const goPrev = useCallback(() => {
    if (!hasData) return
    setSlideIndex((prev) => {
      elapsedRef.current = 0
      setProgressPct(0)
      return Math.max(0, prev - 1)
    })
  }, [hasData])

  const jumpToSlide = useCallback((idx: number) => {
    elapsedRef.current = 0
    setProgressPct(0)
    setSlideIndex(idx)
  }, [])

  // Auto-advance timer (paused on final summary slide or when user pauses)
  useEffect(() => {
    if (!isOpen || !hasData || isPaused || currentSlide === 'summary') {
      return
    }
    let lastTick = performance.now()
    const interval = window.setInterval(() => {
      const now = performance.now()
      const delta = now - lastTick
      lastTick = now
      elapsedRef.current += delta
      const pct = Math.min(100, (elapsedRef.current / SLIDE_DURATION_MS) * 100)
      setProgressPct(pct)
      if (elapsedRef.current >= SLIDE_DURATION_MS) {
        elapsedRef.current = 0
        setProgressPct(0)
        setSlideIndex((prev) => (prev < slides.length - 1 ? prev + 1 : prev))
      }
    }, 60)

    return () => window.clearInterval(interval)
  }, [isOpen, hasData, isPaused, currentSlide, slides.length])

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowRight') {
        goNext()
      } else if (e.key === 'ArrowLeft') {
        goPrev()
      } else if (e.key === ' ') {
        e.preventDefault()
        setIsPaused((p) => !p)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose, goNext, goPrev])

  // Animated counters
  const animTotalConcerts = useCountUp(stats.totalConcerts, currentSlide === 'numbers')
  const animUniqueVenues = useCountUp(stats.uniqueVenues, currentSlide === 'numbers')
  const animUniqueCities = useCountUp(stats.uniqueCities, currentSlide === 'numbers')
  const animDistanceKm = useCountUp(stats.totalDistanceKm, currentSlide === 'map')

  const activePosterTheme = WRAPPED_POSTER_THEMES[posterThemeIdx] || WRAPPED_POSTER_THEMES[0]
  const displayUserName = isDemoMode
    ? isZh
      ? '範例樂迷'
      : 'Demo Fan'
    : user?.nickname?.trim() || (isZh ? '台灣樂迷' : 'Concert Fan')

  const triggerPosterDownload = useCallback(() => {
    const canvas = renderWrappedPosterCanvas(stats, displayUserName, activePosterTheme, lang)
    const dataUrl = canvas.toDataURL('image/png')
    const link = document.createElement('a')
    link.download = `2026-concert-wrapped-${displayUserName.replace(/\s+/g, '_')}.png`
    link.href = dataUrl
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }, [stats, displayUserName, activePosterTheme, lang])

  const handleDownloadPoster = async () => {
    if (isExporting) return
    setIsExporting(true)
    try {
      triggerPosterDownload()
      onShowToast?.(
        isZh ? '已下載 2026 Wrapped 限動圖！快去發限動吧' : '2026 Wrapped story card downloaded!',
        'success'
      )
    } catch (err) {
      console.error('[Wrapped2026] Export failed:', err)
      onShowToast?.(isZh ? '圖片產生失敗，請稍後再試' : 'Failed to generate image', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  const handleSharePoster = async () => {
    if (isExporting) return
    setIsExporting(true)
    const shareText = isZh
      ? `我的 2026 台灣演唱會年度回顧出爐啦！今年看了 ${stats.totalConcerts} 場現場、解鎖 ${stats.uniqueVenues} 個場館，我的追星人格是「${stats.persona.titleZh}」✨ #2026ConcertWrapped`
      : `My 2026 Taiwan Concert Wrapped is here! ${stats.totalConcerts} shows across ${stats.uniqueVenues} venues — Persona: ${stats.persona.titleEn} ✨ #2026ConcertWrapped`

    try {
      const canvas = renderWrappedPosterCanvas(stats, displayUserName, activePosterTheme, lang)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))

      if (blob && typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([blob], '2026-concert-wrapped.png', { type: 'image/png' })
        const sharePayload: ShareData = {
          title: '2026 Concert Wrapped',
          text: shareText,
          files: [file],
        }
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share(sharePayload)
          onShowToast?.(isZh ? '分享成功！' : 'Shared successfully!', 'success')
          return
        }
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText)
      }
      triggerPosterDownload()
      onShowToast?.(
        isZh ? '已複製分享文案並下載海報圖！' : 'Share text copied & poster downloaded!',
        'info'
      )
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        triggerPosterDownload()
      }
    } finally {
      setIsExporting(false)
    }
  }

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hasData || currentSlide === 'summary') return
    const target = e.target as HTMLElement
    if (target.closest('button, a, input')) return

    const rect = e.currentTarget.getBoundingClientRect()
    const clickX = e.clientX - rect.left
    if (clickX < rect.width * 0.3) {
      goPrev()
    } else {
      goNext()
    }
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0]
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() }
  }

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || !hasData) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touchStartRef.current.x
    const dy = t.clientY - touchStartRef.current.y
    touchStartRef.current = null
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  if (!isOpen) return null

  const maxMonthly = Math.max(1, ...stats.monthlyCounts)
  const monthLabels = isZh ? MONTH_LABELS_ZH : MONTH_LABELS_EN

  return (
    <div
      className="wrapped-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="2026 Concert Wrapped"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="wrapped-stage-wrapper">
        {/* Desktop Prev Button */}
        {hasData && (
          <button
            type="button"
            className="wrapped-nav-arrow"
            onClick={goPrev}
            disabled={slideIndex === 0}
            aria-label={isZh ? '上一頁' : 'Previous slide'}
          >
            <ChevronLeftIcon size="1.15em" />
          </button>
        )}

        {/* Main 9:16 Story Card */}
        <div
          className={`wrapped-card-frame slide-theme-${currentSlide}`}
          onClick={handleCardClick}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Ambient Kinetic Backdrop */}
          <div className="wrapped-bg-decor">
            <div className="wrapped-orb wrapped-orb-1" />
            <div className="wrapped-orb wrapped-orb-2" />
            <div className="wrapped-kinetic-rings" />
          </div>

          {/* Segmented Progress Bar */}
          {hasData && (
            <div className="wrapped-progress-bar">
              {slides.map((id, idx) => {
                const isDone = idx < slideIndex
                const isCurrent = idx === slideIndex
                const fillWidth = isDone
                  ? '100%'
                  : isCurrent
                    ? currentSlide === 'summary'
                      ? '100%'
                      : `${progressPct}%`
                    : '0%'
                return (
                  <div
                    key={id}
                    className="wrapped-progress-track"
                    onClick={(ev) => {
                      ev.stopPropagation()
                      jumpToSlide(idx)
                    }}
                  >
                    <div
                      className={`wrapped-progress-fill${isDone ? ' done' : ''}`}
                      style={{ width: fillWidth }}
                    />
                  </div>
                )
              })}
            </div>
          )}

          {/* Top Bar */}
          <div className="wrapped-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <span className="wrapped-brand-pill">
                <span className="wrapped-brand-dot" />
                2026 WRAPPED
              </span>
              {isDemoMode && (
                <span className="wrapped-demo-tag">
                  {isZh ? '範例預覽' : 'DEMO'}
                </span>
              )}
            </div>

            <div className="wrapped-topbar-actions">
              {hasData && stats.featuredSpotifyUrl && onPlaySpotifyTrack && (
                <button
                  type="button"
                  className="wrapped-icon-btn spotify-bgm-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    onPlaySpotifyTrack(stats.featuredSpotifyUrl!)
                  }}
                  title={isZh ? '播放年度代表曲' : 'Play Soundtrack'}
                >
                  <MusicIcon size="0.95em" />
                  <span>BGM</span>
                </button>
              )}

              {hasData && currentSlide !== 'summary' && (
                <button
                  type="button"
                  className="wrapped-icon-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsPaused((p) => !p)
                  }}
                  title={isPaused ? (isZh ? '繼續播放' : 'Resume') : (isZh ? '暫停' : 'Pause')}
                  aria-label={isPaused ? 'Resume' : 'Pause'}
                >
                  {isPaused ? (
                    <PlayIcon size="0.9em" />
                  ) : (
                    <svg
                      width="0.9em"
                      height="0.9em"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  )}
                </button>
              )}

              <button
                type="button"
                className="wrapped-icon-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  onClose()
                }}
                aria-label={isZh ? '關閉' : 'Close'}
              >
                <CloseIcon size="1em" />
              </button>
            </div>
          </div>

          {/* Slide Content */}
          <div className="wrapped-slide-body" key={`${currentSlide}-${isDemoMode ? 'demo' : 'real'}`}>
            {currentSlide === 'empty' && (
              <div className="w-empty-wrap">
                <div className="w-empty-icon w-anim w-d1">
                  <TicketIcon size="2.4rem" />
                </div>
                <div className="w-kicker w-anim w-d1">2026 CONCERT WRAPPED</div>
                <h2 className="w-headline w-anim w-d2">
                  {isZh ? '你的 2026 現場舞台還在等你點亮！' : 'Your 2026 Stage Awaits!'}
                </h2>
                <p className="w-subcopy w-anim w-d3">
                  {isZh
                    ? '目前找不到日期在 2026 年的演唱會紀錄。只要補登今年去過的場次，就能馬上生成專屬於你的 2026 年度追星回顧與限動海報！'
                    : 'No concerts dated in 2026 yet. Log your 2026 live shows to unlock your personalized Wrapped story & shareable poster!'}
                </p>

                <div className="w-limited-pill w-anim w-d3" style={{ alignSelf: 'center' }}>
                  <SparklesIcon size="0.95em" />
                  <span>
                    {isZh
                      ? `限時開放至 ${windowStatus.endLabel}（剩餘 ${windowStatus.remainingDays} 天）`
                      : `Limited event until ${windowStatus.endLabel} (${windowStatus.remainingDays}d left)`}
                  </span>
                </div>

                <div className="w-empty-actions w-anim w-d4">
                  {onOpenAddConcert && (
                    <button
                      type="button"
                      className="w-btn-primary"
                      onClick={(e) => {
                        e.stopPropagation()
                        onClose()
                        onOpenAddConcert()
                      }}
                    >
                      <PlusIcon size="1em" />
                      <span>{isZh ? '立即補登 2026 演唱會紀錄' : 'Log a 2026 Concert Now'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="w-btn-secondary"
                    onClick={(e) => {
                      e.stopPropagation()
                      setIsDemoMode(true)
                      setSlideIndex(0)
                      elapsedRef.current = 0
                    }}
                  >
                    <SparklesIcon size="1em" />
                    <span>{isZh ? '先預覽 2026 Wrapped 範例效果' : 'Preview Demo 2026 Wrapped'}</span>
                  </button>
                </div>
              </div>
            )}

            {currentSlide === 'intro' && (
              <div className="w-intro-wrap">
                <div>
                  <div className="w-intro-user-chip w-anim w-d1">
                    <div className="w-intro-avatar">
                      {!isDemoMode && user?.avatarUrl && (user.avatarUrl.startsWith('http') || user.avatarUrl.startsWith('data:image')) ? (
                        <img src={user.avatarUrl} alt={displayUserName} />
                      ) : (
                        displayUserName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>{displayUserName}</span>
                  </div>

                  <div className="w-intro-year-stack w-anim w-d2">
                    <div className="w-intro-year-ghost">2026</div>
                    <div className="w-intro-year-main">2026</div>
                  </div>

                  <h2 className="w-headline w-anim w-d3" style={{ fontSize: '1.9rem' }}>
                    {isZh ? '你的台灣現場\n年度追星回顧' : 'Your Taiwan Live\nYear in Review'}
                  </h2>

                  <p className="w-subcopy w-anim w-d4">
                    {isZh
                      ? '這一年的燈海、安可、尖叫聲與散場微風，我們都替你收藏好了。準備好重溫 2026 了嗎？'
                      : 'Every lightstick ocean, encore, and post-show rush from 2026—captured just for you.'}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="w-limited-pill w-anim w-d4">
                    <SparklesIcon size="0.95em" />
                    <span>
                      {isZh
                        ? `兩週限定 · 開放至 ${windowStatus.endLabel}（剩 ${windowStatus.remainingDays} 天）`
                        : `2-Week Special · Until ${windowStatus.endLabel} (${windowStatus.remainingDays}d left)`}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="w-tap-cta w-anim w-d5"
                    onClick={(e) => {
                      e.stopPropagation()
                      goNext()
                    }}
                  >
                    <span>{isZh ? '點擊開啟你的 2026 Wrapped' : 'Tap to start your 2026 Wrapped'}</span>
                    <ArrowRightIcon size="1.1em" style={{ color: 'var(--w-accent)' }} />
                  </button>
                </div>
              </div>
            )}

            {currentSlide === 'numbers' && (
              <div>
                <div className="w-kicker w-anim w-d1">
                  {isZh ? 'CHAPTER 01 · 2026 總覽' : 'CHAPTER 01 · THE BIG PICTURE'}
                </div>
                <h2 className="w-headline w-anim w-d1">
                  {isZh ? '這一年，你走進了無數個發光的夜晚' : 'A year lit up by live music'}
                </h2>

                <div className="w-hero-stat-box w-anim w-d2">
                  <div className="w-hero-stat-num">{animTotalConcerts}</div>
                  <div className="w-hero-stat-label">
                    {isZh ? '場 2026 現場演出紀錄' : 'Live Shows Attended in 2026'}
                  </div>
                </div>

                <div className="w-mini-grid-2 w-anim w-d3">
                  <div className="w-stat-tile">
                    <div className="w-stat-tile-val">{animUniqueVenues}</div>
                    <div className="w-stat-tile-label">
                      {isZh ? '解鎖台灣場館' : 'Venues Unlocked'}
                    </div>
                  </div>
                  <div className="w-stat-tile">
                    <div className="w-stat-tile-val">{animUniqueCities}</div>
                    <div className="w-stat-tile-label">
                      {isZh ? '踏足台灣縣市' : 'Cities Explored'}
                    </div>
                  </div>
                </div>

                {stats.estimatedAudienceTotal > 0 && (
                  <div className="w-audience-banner w-anim w-d4">
                    {isZh ? (
                      <>
                        你在 2026 年累計和超過{' '}
                        <strong>
                          {stats.estimatedAudienceTotal >= 10000
                            ? `${(stats.estimatedAudienceTotal / 10000).toFixed(1)} 萬`
                            : stats.estimatedAudienceTotal.toLocaleString()}
                        </strong>{' '}
                        名觀眾在場館裡一起大合唱！
                      </>
                    ) : (
                      <>
                        You shared live venues with a combined capacity of{' '}
                        <strong>{stats.estimatedAudienceTotal.toLocaleString()}</strong> fans in 2026!
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {currentSlide === 'artists' && (
              <div>
                <div className="w-kicker w-anim w-d1">
                  {isZh ? 'CHAPTER 02 · 2026 本命藝人' : 'CHAPTER 02 · TOP ARTISTS'}
                </div>
                <h2 className="w-headline w-anim w-d1">
                  {isZh ? '今年最讓你心動的舞台是⋯' : 'Who owned your 2026 stage?'}
                </h2>

                {stats.topArtists[0] && (
                  <div className="w-top1-artist-card w-anim w-d2">
                    <span className="w-top1-badge">
                      <TrophyIcon size="0.95em" />
                      <span>{isZh ? '2026 年度本命 #1' : '#1 ARTIST OF 2026'}</span>
                    </span>
                    <div className="w-top1-name">{stats.topArtists[0].name}</div>
                    <div className="w-top1-meta">
                      {isZh
                        ? `2026 年共見面 ${stats.topArtists[0].count} 次 · 佔你今年總場次的 ${Math.round((stats.topArtists[0].count / stats.totalConcerts) * 100)}%`
                        : `Seen ${stats.topArtists[0].count}x in 2026 · ${Math.round((stats.topArtists[0].count / stats.totalConcerts) * 100)}% of your shows`}
                    </div>
                  </div>
                )}

                {stats.topArtists.length > 1 && (
                  <div className="w-artist-rank-list w-anim w-d3">
                    {stats.topArtists.slice(0, 5).map((item, idx) => {
                      const pct = Math.max(16, Math.round((item.count / stats.topArtists[0].count) * 100))
                      return (
                        <div key={item.name} className="w-artist-rank-row">
                          <div className="w-artist-rank-top">
                            <div className="w-artist-rank-left">
                              <span className="w-artist-rank-idx">#{idx + 1}</span>
                              <span className="w-artist-rank-name">{item.name}</span>
                            </div>
                            <span className="w-artist-rank-count">
                              {isZh ? `${item.count} 場` : `${item.count}x`}
                            </span>
                          </div>
                          <div className="w-bar-track">
                            <div className="w-bar-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {currentSlide === 'map' && (
              <div>
                <div className="w-kicker w-anim w-d1">
                  {isZh ? 'CHAPTER 03 · 台灣追星足跡' : 'CHAPTER 03 · TAIWAN FOOTPRINT'}
                </div>
                <h2 className="w-headline w-anim w-d1">
                  {isZh ? '你的 2026 追星版圖' : 'Your 2026 Map of Taiwan'}
                </h2>

                <div className="w-map-split w-anim w-d2">
                  <div className="w-mini-map-box">
                    <svg viewBox="255 180 380 600" className="w-mini-map-svg">
                      {MAINLAND_PATHS.map(([county, pathD]) => (
                        <path
                          key={county}
                          d={pathD}
                          fill="rgba(255,255,255,0.13)"
                          stroke="rgba(0,229,255,0.34)"
                          strokeWidth="1.4"
                        />
                      ))}
                      {stats.topVenues.map((v) =>
                        typeof v.x === 'number' && typeof v.y === 'number' ? (
                          <g key={v.venueId}>
                            <circle
                              cx={v.x}
                              cy={v.y}
                              r="12"
                              fill="rgba(184,255,41,0.45)"
                              className="w-map-pin-pulse"
                            />
                            <circle
                              cx={v.x}
                              cy={v.y}
                              r="6.5"
                              fill="#b8ff29"
                              stroke="#ffffff"
                              strokeWidth="2.2"
                            />
                          </g>
                        ) : null
                      )}
                    </svg>
                  </div>

                  <div className="w-map-metrics">
                    <div className="w-venue-highlight">
                      <div className="w-venue-highlight-label">
                        {isZh ? '2026 第二個家' : 'TOP VENUE'}
                      </div>
                      <div className="w-venue-highlight-name">
                        {stats.topVenues[0]?.venueName || '—'}
                      </div>
                      <div className="w-venue-highlight-sub">
                        {stats.topVenues[0]
                          ? isZh
                            ? `${stats.topVenues[0].city} · 報到 ${stats.topVenues[0].count} 次`
                            : `${stats.topVenues[0].city} · ${stats.topVenues[0].count} visits`
                          : ''}
                      </div>
                    </div>

                    <div className="w-venue-highlight">
                      <div className="w-venue-highlight-label">
                        {isZh ? '跨場館奔波里程' : 'DISTANCE TRAVELED'}
                      </div>
                      <div
                        className="w-venue-highlight-name"
                        style={{ color: 'var(--w-accent-2)', fontSize: '1.55rem' }}
                      >
                        {animDistanceKm > 0 ? `${animDistanceKm.toLocaleString()} km` : isZh ? '在地深耕' : 'Local Pro'}
                      </div>
                      <div className="w-venue-highlight-sub">
                        {stats.totalDistanceKm >= 900
                          ? isZh
                            ? `相當於環島約 ${(stats.totalDistanceKm / 900).toFixed(1)} 圈！`
                            : `Like circling Taiwan ${(stats.totalDistanceKm / 900).toFixed(1)}x!`
                          : stats.totalDistanceKm > 0
                            ? isZh
                              ? '為了現場奔赴的每一公里都值得'
                              : 'Every kilometer for live music'
                            : isZh
                              ? '把家鄉場館當自己家在跑'
                              : 'Home-turf concert regular'}
                      </div>
                    </div>
                  </div>
                </div>

                {stats.citiesList.length > 0 && (
                  <div className="w-anim w-d3">
                    <div style={{ fontSize: '0.76rem', color: 'rgba(255,255,255,0.7)', fontWeight: 700 }}>
                      {isZh ? '2026 點亮城市' : 'Cities Lit Up in 2026'}
                    </div>
                    <div className="w-cities-pills">
                      {stats.citiesList.map((city) => (
                        <span key={city} className="w-city-pill">
                          <PinIcon size="0.9em" />
                          <span>{city}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentSlide === 'rhythm' && (
              <div>
                <div className="w-kicker w-anim w-d1">
                  {isZh ? 'CHAPTER 04 · 2026 追星節奏' : 'CHAPTER 04 · YOUR 2026 RHYTHM'}
                </div>
                <h2 className="w-headline w-anim w-d1">
                  {isZh
                    ? `${MONTH_LABELS_ZH[stats.peakMonthIndex]}是你最瘋狂的一個月`
                    : `${MONTH_LABELS_EN[stats.peakMonthIndex]} was your loudest month`}
                </h2>
                <p className="w-subcopy w-anim w-d1">
                  {isZh
                    ? `光這一個月就衝了 ${stats.peakMonthCount} 場演出！${stats.maxConsecutiveDays >= 2 ? `最高還創下連看 ${stats.maxConsecutiveDays} 天的神紀錄。` : ''}`
                    : `You packed ${stats.peakMonthCount} show${stats.peakMonthCount > 1 ? 's' : ''} into ${MONTH_LABELS_EN[stats.peakMonthIndex]} alone!`}
                </p>

                <div className="w-eq-card w-anim w-d2">
                  <div className="w-eq-bars">
                    {stats.monthlyCounts.map((cnt, idx) => {
                      const heightPct = cnt > 0 ? Math.max(16, Math.round((cnt / maxMonthly) * 100)) : 8
                      const isPeak = idx === stats.peakMonthIndex && cnt > 0
                      return (
                        <div key={idx} className="w-eq-col">
                          <span className="w-eq-count">{cnt > 0 ? cnt : ''}</span>
                          <div
                            className={`w-eq-bar${cnt > 0 ? ' has-val' : ''}${isPeak ? ' peak' : ''}`}
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className="w-eq-month">{monthLabels[idx].replace('月', '')}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="w-timeline-milestones w-anim w-d3">
                  {stats.firstConcert && (
                    <div className="w-milestone-card">
                      <div>
                        <div className="w-milestone-tag">
                          <CalendarIcon size="0.95em" />
                          <span>{isZh ? '2026 開場第一站' : 'FIRST SHOW OF 2026'}</span>
                        </div>
                        <div className="w-milestone-title">{stats.firstConcert.artist}</div>
                        <div className="w-milestone-sub">
                          {stats.firstConcert.date} · {stats.firstConcert.venueName}
                        </div>
                      </div>
                    </div>
                  )}

                  {stats.latestConcert && stats.latestConcert.id !== stats.firstConcert?.id && (
                    <div className="w-milestone-card">
                      <div>
                        <div className="w-milestone-tag" style={{ color: '#38bdf8' }}>
                          <SparklesIcon size="0.95em" />
                          <span>{isZh ? '2026 年度壓軸' : 'LATEST SHOW OF 2026'}</span>
                        </div>
                        <div className="w-milestone-title">{stats.latestConcert.artist}</div>
                        <div className="w-milestone-sub">
                          {stats.latestConcert.date} · {stats.latestConcert.venueName}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {currentSlide === 'memories' && (
              <div>
                <div className="w-kicker w-anim w-d1">
                  {isZh ? 'CHAPTER 05 · 現場回憶與手札' : 'CHAPTER 05 · MEMORIES & NOTES'}
                </div>
                <h2 className="w-headline w-anim w-d1">
                  {isZh ? '你把 2026 的感動都寫了下來' : 'Every encore, preserved'}
                </h2>

                <div className="w-mini-grid-2 w-anim w-d2" style={{ marginTop: '10px' }}>
                  <div className="w-stat-tile">
                    <div className="w-stat-tile-val" style={{ color: 'var(--w-accent)' }}>
                      {stats.totalNotesChars.toLocaleString()}
                    </div>
                    <div className="w-stat-tile-label">
                      {isZh ? '字 · 2026 觀後心得' : 'Characters Journaled'}
                    </div>
                  </div>
                  <div className="w-stat-tile">
                    <div className="w-stat-tile-val" style={{ color: 'var(--w-accent-2)' }}>
                      {stats.totalPhotos > 0 ? stats.totalPhotos : stats.reviewLikes2026}
                    </div>
                    <div className="w-stat-tile-label">
                      {stats.totalPhotos > 0
                        ? isZh
                          ? '張 · 上傳現場照片'
                          : 'Photos Captured'
                        : isZh
                          ? '個 · 社群心得獲讚'
                          : 'Community Likes'}
                    </div>
                  </div>
                </div>

                {stats.photoSamples.length > 0 && (
                  <div className="w-photo-strip w-anim w-d3">
                    {stats.photoSamples.slice(0, 4).map((src, i) => (
                      <div key={i} className="w-photo-polaroid">
                        <img src={src} alt={`2026 memory ${i + 1}`} />
                      </div>
                    ))}
                  </div>
                )}

                {stats.featuredQuote && (
                  <div className="w-quote-card w-anim w-d4">
                    「{stats.featuredQuote.text}」
                    <div className="w-quote-meta">
                      — {stats.featuredQuote.artist} · {stats.featuredQuote.date}
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentSlide === 'persona' && (
              <div className="w-persona-stage">
                <div className="w-persona-badge w-anim w-d1">
                  <SparklesIcon size="0.95em" />
                  <span>{isZh ? stats.persona.badgeZh : stats.persona.badgeEn}</span>
                </div>

                <h2 className="w-persona-title w-anim w-d2">
                  {isZh ? stats.persona.titleZh : stats.persona.titleEn}
                </h2>

                <p className="w-persona-subtitle w-anim w-d3">
                  {isZh ? stats.persona.subtitleZh : stats.persona.subtitleEn}
                </p>

                <div className="w-persona-desc-box w-anim w-d4">
                  {isZh ? stats.persona.descZh : stats.persona.descEn}
                </div>

                <div className="w-trait-row w-anim w-d5">
                  {(isZh ? stats.persona.traitsZh : stats.persona.traitsEn).map((trait) => (
                    <span key={trait} className="w-trait-chip">
                      #{trait}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {currentSlide === 'summary' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                <div>
                  <div className="w-kicker w-anim w-d1">
                    {isZh ? '2026 年度戰績卡 · 換個配色再分享' : 'YOUR 2026 WRAPPED CARD'}
                  </div>

                  {/* Live Summary Poster Preview */}
                  <div
                    className="w-summary-preview w-anim w-d2"
                    style={{
                      background: `linear-gradient(150deg, ${activePosterTheme.bgStart} 0%, ${activePosterTheme.bgMid} 55%, ${activePosterTheme.bgEnd} 100%)`,
                      borderColor: `${activePosterTheme.accent}66`,
                    }}
                  >
                    <div className="w-summary-header">
                      <div>
                        <span
                          className="w-summary-year-badge"
                          style={{
                            background: `${activePosterTheme.accent}28`,
                            color: activePosterTheme.accent,
                          }}
                        >
                          2026 CONCERT WRAPPED
                        </span>
                        <div className="w-summary-user">{displayUserName}</div>
                      </div>
                      <span
                        className="w-summary-persona-pill"
                        style={{ color: activePosterTheme.accent }}
                      >
                        {isZh ? stats.persona.titleZh : stats.persona.titleEn}
                      </span>
                    </div>

                    <div className="w-summary-kpi-row">
                      <div className="w-summary-kpi">
                        <div className="w-summary-kpi-val" style={{ color: activePosterTheme.accent }}>
                          {stats.totalConcerts}
                        </div>
                        <div className="w-summary-kpi-lbl">{isZh ? '2026 場次' : 'Shows'}</div>
                      </div>
                      <div className="w-summary-kpi">
                        <div className="w-summary-kpi-val" style={{ color: activePosterTheme.accentAlt }}>
                          {stats.uniqueVenues}
                        </div>
                        <div className="w-summary-kpi-lbl">{isZh ? '解鎖場館' : 'Venues'}</div>
                      </div>
                      <div className="w-summary-kpi">
                        <div className="w-summary-kpi-val" style={{ color: '#ffffff' }}>
                          {stats.totalDistanceKm > 0 ? stats.totalDistanceKm.toLocaleString() : stats.uniqueCities}
                        </div>
                        <div className="w-summary-kpi-lbl">
                          {stats.totalDistanceKm > 0
                            ? isZh
                              ? '奔波公里'
                              : 'km'
                            : isZh
                              ? '跨足縣市'
                              : 'Cities'}
                        </div>
                      </div>
                    </div>

                    <div className="w-summary-cols">
                      <div>
                        <div className="w-summary-col-title" style={{ color: activePosterTheme.accent }}>
                          TOP ARTISTS
                        </div>
                        {stats.topArtists.slice(0, 3).map((a, idx) => (
                          <div key={a.name} className="w-summary-col-item">
                            {idx + 1}. {a.name} ({a.count})
                          </div>
                        ))}
                      </div>
                      <div>
                        <div className="w-summary-col-title" style={{ color: activePosterTheme.accentAlt }}>
                          TOP VENUE
                        </div>
                        <div className="w-summary-col-item">
                          {stats.topVenues[0]?.venueName || '—'}
                        </div>
                        <div className="w-summary-col-item" style={{ opacity: 0.72, fontSize: '0.74rem' }}>
                          {stats.topVenues[0]
                            ? isZh
                              ? `${stats.topVenues[0].city} · ${stats.topVenues[0].count} 次`
                              : `${stats.topVenues[0].city} · ${stats.topVenues[0].count}x`
                            : ''}
                        </div>
                        <div
                          className="w-summary-col-title"
                          style={{ color: activePosterTheme.accent, marginTop: '8px' }}
                        >
                          PEAK MONTH
                        </div>
                        <div className="w-summary-col-item">
                          {monthLabels[stats.peakMonthIndex]} ({stats.peakMonthCount})
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Theme Color Switcher */}
                  <div className="w-theme-picker w-anim w-d3">
                    {WRAPPED_POSTER_THEMES.map((tItem, idx) => (
                      <button
                        key={tItem.id}
                        type="button"
                        className={`w-theme-dot${posterThemeIdx === idx ? ' active' : ''}`}
                        style={{
                          background: `linear-gradient(135deg, ${tItem.accent}, ${tItem.accentAlt})`,
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setPosterThemeIdx(idx)
                        }}
                        title={isZh ? tItem.nameZh : tItem.nameEn}
                        aria-label={isZh ? tItem.nameZh : tItem.nameEn}
                      />
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="w-anim w-d4">
                  <div className="w-share-actions">
                    <button
                      type="button"
                      className="w-btn-primary"
                      disabled={isExporting}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDownloadPoster()
                      }}
                    >
                      <DownloadIcon size="1em" />
                      <span>{isExporting ? (isZh ? '產生中...' : 'Saving...') : isZh ? '下載限動圖' : 'Save 9:16 PNG'}</span>
                    </button>
                    <button
                      type="button"
                      className="w-btn-secondary"
                      disabled={isExporting}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSharePoster()
                      }}
                    >
                      <svg
                        width="1em"
                        height="1em"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </svg>
                      <span>{isZh ? '分享戰績' : 'Share'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="w-btn-ghost"
                    onClick={(e) => {
                      e.stopPropagation()
                      jumpToSlide(0)
                    }}
                  >
                    <RefreshIcon size="0.95em" />
                    <span>{isZh ? '從頭再看一次 2026 Wrapped' : 'Replay 2026 Wrapped'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Next Button */}
        {hasData && (
          <button
            type="button"
            className="wrapped-nav-arrow"
            onClick={goNext}
            disabled={slideIndex >= slides.length - 1}
            aria-label={isZh ? '下一頁' : 'Next slide'}
          >
            <ChevronRightIcon size="1.15em" />
          </button>
        )}
      </div>
    </div>
  )
}
