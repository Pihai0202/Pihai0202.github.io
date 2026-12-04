import type { Concert, SystemConfig, Venue } from '../types'
import { VENUES } from '../constants/venues'
import { TAIWAN_PATHS } from '../constants/taiwanPaths'

export const WRAPPED_YEAR = 2026

// Two-week limited-time window (2026-12-04 ~ 2026-12-18, Asia/Taipei UTC+8)
export const DEFAULT_WRAPPED_START = '2026-12-04T00:00:00+08:00'
export const DEFAULT_WRAPPED_END = '2026-12-18T23:59:59+08:00'

export interface WrappedWindowStatus {
  isActive: boolean
  isBeforeStart: boolean
  isAfterEnd: boolean
  startDate: Date
  endDate: Date
  remainingDays: number
  endLabel: string
}

export function getWrappedWindowStatus(
  config?: SystemConfig | null,
  now: Date = new Date()
): WrappedWindowStatus {
  const startRaw = config?.wrappedStartAt?.trim() || DEFAULT_WRAPPED_START
  const endRaw = config?.wrappedEndAt?.trim() || DEFAULT_WRAPPED_END

  const parsedStart = new Date(startRaw)
  const parsedEnd = new Date(endRaw)
  const startDate = Number.isNaN(parsedStart.getTime()) ? new Date(DEFAULT_WRAPPED_START) : parsedStart
  const endDate = Number.isNaN(parsedEnd.getTime()) ? new Date(DEFAULT_WRAPPED_END) : parsedEnd

  const nowMs = now.getTime()
  const isBeforeStart = nowMs < startDate.getTime()
  const isAfterEnd = nowMs > endDate.getTime()

  const enabledFlag = config?.wrappedEnabled !== false
  const isActive = enabledFlag && !isBeforeStart && !isAfterEnd

  const diffMs = Math.max(0, endDate.getTime() - nowMs)
  const remainingDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))

  const endMonth = endDate.getMonth() + 1
  const endDay = endDate.getDate()
  const endLabel = `${endMonth}/${endDay}`

  return {
    isActive,
    isBeforeStart,
    isAfterEnd,
    startDate,
    endDate,
    remainingDays,
    endLabel,
  }
}

export function isConcertIn2026(concert: Concert): boolean {
  const d = (concert.date || '').trim()
  if (!d) return false
  return /^2026([-/.]|$)/.test(d)
}

function parseConcertDate(dateStr: string): Date | null {
  const normalized = (dateStr || '').trim().replace(/[/.]/g, '-')
  const match = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const day = Number(match[3])
  const d = new Date(y, m - 1, day)
  return Number.isNaN(d.getTime()) ? null : d
}

function parseCapacityNumber(capacity?: string): number {
  if (!capacity) return 0
  const digits = capacity.replace(/[^0-9]/g, '')
  const val = parseInt(digits, 10)
  return Number.isFinite(val) ? val : 0
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

export interface ArtistRankItem {
  name: string
  count: number
  concerts: Concert[]
  coverUrl?: string
  spotifyUrl?: string
}

export interface VenueRankItem {
  venueId: string
  venueName: string
  city: string
  count: number
  x?: number
  y?: number
  capacity: number
}

export interface WrappedPersona {
  id: string
  badgeZh: string
  badgeEn: string
  titleZh: string
  titleEn: string
  subtitleZh: string
  subtitleEn: string
  descZh: string
  descEn: string
  traitsZh: string[]
  traitsEn: string[]
  accent: string
}

export interface Wrapped2026Stats {
  year: number
  totalConcerts: number
  uniqueArtists: number
  uniqueVenues: number
  uniqueCities: number
  citiesList: string[]
  estimatedAudienceTotal: number
  totalDistanceKm: number
  topArtists: ArtistRankItem[]
  topVenues: VenueRankItem[]
  monthlyCounts: number[] // 12 entries for Jan..Dec
  peakMonthIndex: number // 0..11
  peakMonthCount: number
  firstConcert: Concert | null
  latestConcert: Concert | null
  weekendRatio: number // 0..100
  maxConsecutiveDays: number
  totalNotesChars: number
  totalPhotos: number
  photoSamples: string[]
  featuredQuote: { text: string; artist: string; concertName: string; date: string } | null
  featuredSpotifyUrl: string | null
  reviewCount2026: number
  reviewLikes2026: number
  persona: WrappedPersona
  sortedConcerts: Concert[]
}

const PERSONAS: Record<string, WrappedPersona> = {
  tourKing: {
    id: 'tourKing',
    badgeZh: '2026 追星人格 · 01',
    badgeEn: '2026 CONCERT PERSONA · 01',
    titleZh: '南北奔波巡迴王',
    titleEn: 'Island-Hopping Tour Royalty',
    subtitleZh: '高鐵與舞台之間，都是你的主場',
    subtitleEn: 'High-speed rail to front row, Taiwan is your stage',
    descZh: '2026 年你跨越多座城市只為親眼見證每一場震撼現場，距離從來不是你與音樂之間的阻礙。',
    descEn: 'You crossed multiple cities in 2026 to chase live magic—no distance could stand between you and the encore.',
    traitsZh: ['跨縣市制霸', '說走就走', '現場行動派'],
    traitsEn: ['Multi-City Explorer', 'Road-Trip Ready', 'Live Devotee'],
    accent: '#00e5ff',
  },
  superFan: {
    id: 'superFan',
    badgeZh: '2026 追星人格 · 02',
    badgeEn: '2026 CONCERT PERSONA · 02',
    titleZh: '死忠全勤鐵粉',
    titleEn: 'All-In Devoted Superfan',
    subtitleZh: '本命開唱，缺席是不存在的選項',
    subtitleEn: 'When your favorite takes the stage, you are there',
    descZh: '對同一組藝人的熱愛讓你一次又一次走進場館，每首安可與應援口號都早已刻進你的 2026 記憶。',
    descEn: 'Your loyalty shone brightest in 2026—showing up again and again for the artist who defined your soundtrack.',
    traitsZh: ['本命至上', '全勤打卡', '應援滿分'],
    traitsEn: ['Ride-or-Die', 'Encore Regular', 'Pure Loyalty'],
    accent: '#ff2e93',
  },
  stadiumChaser: {
    id: 'stadiumChaser',
    badgeZh: '2026 追星人格 · 03',
    badgeEn: '2026 CONCERT PERSONA · 03',
    titleZh: '巨蛋收割機',
    titleEn: 'Mega-Arena Conqueror',
    subtitleZh: '萬人燈海與震撼音場才是你的歸屬',
    subtitleEn: 'Built for stadium lights and ten-thousand-voice singalongs',
    descZh: '大巨蛋、小巨蛋、世運主場館——你在 2026 年一次次站進萬人合唱的星海之中，見證年度最盛大的演出時刻。',
    descEn: 'From domes to stadiums, you spent 2026 inside Taiwan’s biggest singalongs and brightest lightstick oceans.',
    traitsZh: ['萬人大合唱', '大型場館制霸', '燈海見證者'],
    traitsEn: ['Stadium Energy', 'Arena Collector', 'Lightstick Ocean'],
    accent: '#b8ff29',
  },
  poetChronicle: {
    id: 'poetChronicle',
    badgeZh: '2026 追星人格 · 04',
    badgeEn: '2026 CONCERT PERSONA · 04',
    titleZh: '感性現場文豪',
    titleEn: 'Live-Music Chronicler',
    subtitleZh: '用文字把每一次安可永遠定格',
    subtitleEn: 'Preserving every encore in heartfelt words',
    descZh: '你不只是聽完就走，更把現場的悸動、歌單與淚光都寫進心得裡，讓 2026 的每場演出都能反覆重溫。',
    descEn: 'You didn’t just attend—you documented the setlists, tears, and chills so 2026 stays vivid forever.',
    traitsZh: ['細膩記錄者', '滿滿後遺症', '回憶收藏家'],
    traitsEn: ['Detail Keeper', 'Post-Show Feels', 'Memory Archivist'],
    accent: '#ffd60a',
  },
  indieSoul: {
    id: 'indieSoul',
    badgeZh: '2026 追星人格 · 05',
    badgeEn: '2026 CONCERT PERSONA · 05',
    titleZh: '聽團靈魂探險家',
    titleEn: 'Live-House Explorer',
    subtitleZh: '近距離感受汗水與音浪的真實脈動',
    subtitleEn: 'Close to the amps, alive in the soundwaves',
    descZh: '2026 年你在各具特色的場館裡穿梭，探索多元演出與不同曲風，享受最純粹直接的現場能量。',
    descEn: 'You explored diverse venues and artists across 2026, thriving on raw, up-close live energy.',
    traitsZh: ['品味多元', '場館探險', '音浪上癮'],
    traitsEn: ['Eclectic Taste', 'Venue Hopper', 'Soundwave Seeker'],
    accent: '#a855f7',
  },
  selectiveConnoisseur: {
    id: 'selectiveConnoisseur',
    badgeZh: '2026 追星人格 · 06',
    badgeEn: '2026 CONCERT PERSONA · 06',
    titleZh: '精準出擊鑑賞家',
    titleEn: 'Curated Moment Seeker',
    subtitleZh: '場不在多，每一場都是命中注定',
    subtitleEn: 'Quality over quantity—every show counts',
    descZh: '2026 年你把時間留給最值得的舞台，每一次搶票與進場，都化成了今年最閃閃發亮的夜晚。',
    descEn: 'You saved your nights for the shows that truly mattered, turning each ticket into a core 2026 memory.',
    traitsZh: ['精挑細選', '場場精華', '質感樂迷'],
    traitsEn: ['Curated Lineup', 'Peak Memories', 'True Connoisseur'],
    accent: '#ff5b2e',
  },
}

function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function computeWrapped2026Stats(
  allConcerts: Concert[],
  venuesList: Venue[] = VENUES,
  reviews2026: { likes: number; date?: string; createdAt?: string }[] = [],
  userSpotifyUrl?: string
): Wrapped2026Stats {
  const concerts2026 = allConcerts.filter(isConcertIn2026)

  const sortedConcerts = [...concerts2026].sort((a, b) => {
    const da = parseConcertDate(a.date)?.getTime() ?? 0
    const db = parseConcertDate(b.date)?.getTime() ?? 0
    if (da !== db) return da - db
    return (a.createdAt || '').localeCompare(b.createdAt || '')
  })

  const venueById = new Map<string, Venue>()
  const venueByName = new Map<string, Venue>()
  venuesList.forEach((v) => {
    venueById.set(v.id, v)
    venueByName.set(v.name, v)
  })

  const artistMap = new Map<string, ArtistRankItem>()
  const venueMap = new Map<string, VenueRankItem>()
  const citySet = new Set<string>()
  const monthlyCounts = new Array<number>(12).fill(0)

  let estimatedAudienceTotal = 0
  let totalNotesChars = 0
  let totalPhotos = 0
  const photoSamples: string[] = []
  let weekendCount = 0
  let datedCount = 0
  let featuredQuote: Wrapped2026Stats['featuredQuote'] = null
  let bestQuoteScore = 0
  let concertSpotifyUrl: string | null = null

  const uniqueDayTimestamps: number[] = []
  const visitedCoords: { lat: number; lon: number }[] = []

  sortedConcerts.forEach((c) => {
    const artistName = (c.artist || '').trim() || '未命名演出者'
    if (!artistMap.has(artistName)) {
      artistMap.set(artistName, {
        name: artistName,
        count: 0,
        concerts: [],
        coverUrl: c.coverUrl,
        spotifyUrl: c.spotifyUrl,
      })
    }
    const aEntry = artistMap.get(artistName)!
    aEntry.count += 1
    aEntry.concerts.push(c)
    if (!aEntry.coverUrl && c.coverUrl) aEntry.coverUrl = c.coverUrl
    if (!aEntry.spotifyUrl && c.spotifyUrl) aEntry.spotifyUrl = c.spotifyUrl

    const matchedVenue = venueById.get(c.venueId) || venueByName.get(c.venueName)
    const vKey = c.venueId || c.venueName || 'unknown'
    const vName = c.venueName || matchedVenue?.name || '自訂場館'
    const vCity = (c.venueCity || matchedVenue?.city || '').trim()
    const cap = parseCapacityNumber(matchedVenue?.capacity)
    estimatedAudienceTotal += cap

    if (!venueMap.has(vKey)) {
      venueMap.set(vKey, {
        venueId: vKey,
        venueName: vName,
        city: vCity,
        count: 0,
        x: matchedVenue?.x,
        y: matchedVenue?.y,
        capacity: cap,
      })
    }
    venueMap.get(vKey)!.count += 1

    if (vCity) {
      citySet.add(vCity.replace(/^臺/, '台').replace(/[市縣]$/, ''))
    }

    if (matchedVenue?.latitude && matchedVenue?.longitude) {
      visitedCoords.push({ lat: matchedVenue.latitude, lon: matchedVenue.longitude })
    }

    const parsedDate = parseConcertDate(c.date)
    if (parsedDate) {
      datedCount += 1
      monthlyCounts[parsedDate.getMonth()] += 1
      const dow = parsedDate.getDay()
      if (dow === 0 || dow === 5 || dow === 6) {
        weekendCount += 1
      }
      const dayStart = new Date(
        parsedDate.getFullYear(),
        parsedDate.getMonth(),
        parsedDate.getDate()
      ).getTime()
      if (uniqueDayTimestamps[uniqueDayTimestamps.length - 1] !== dayStart) {
        uniqueDayTimestamps.push(dayStart)
      }
    }

    const cleanNote = stripMarkdown(c.notes || '')
    totalNotesChars += cleanNote.length
    if (cleanNote.length >= 8) {
      const score = Math.min(cleanNote.length, 160)
      if (score > bestQuoteScore) {
        bestQuoteScore = score
        featuredQuote = {
          text: cleanNote.length > 92 ? `${cleanNote.slice(0, 90)}…` : cleanNote,
          artist: artistName,
          concertName: c.concertName || vName,
          date: c.date,
        }
      }
    }

    if (Array.isArray(c.media)) {
      c.media.forEach((m) => {
        if (m.dataUrl && (!m.type || m.type.startsWith('image/'))) {
          totalPhotos += 1
          if (photoSamples.length < 4) {
            photoSamples.push(m.dataUrl)
          }
        }
      })
    }
    if (c.coverUrl && photoSamples.length < 4 && !photoSamples.includes(c.coverUrl)) {
      photoSamples.push(c.coverUrl)
    }

    if (!concertSpotifyUrl && c.spotifyUrl) {
      concertSpotifyUrl = c.spotifyUrl
    }
  })

  // Calculate chronological distance across visited venues
  let totalDistanceKm = 0
  for (let i = 1; i < visitedCoords.length; i++) {
    const prev = visitedCoords[i - 1]
    const curr = visitedCoords[i]
    const km = haversineKm(prev.lat, prev.lon, curr.lat, curr.lon)
    if (km >= 1) {
      totalDistanceKm += km
    }
  }
  totalDistanceKm = Math.round(totalDistanceKm)

  // Max consecutive days attending concerts
  let maxConsecutiveDays = uniqueDayTimestamps.length > 0 ? 1 : 0
  let currentStreak = 1
  for (let i = 1; i < uniqueDayTimestamps.length; i++) {
    const diffDays = Math.round((uniqueDayTimestamps[i] - uniqueDayTimestamps[i - 1]) / (1000 * 60 * 60 * 24))
    if (diffDays === 1) {
      currentStreak += 1
      if (currentStreak > maxConsecutiveDays) maxConsecutiveDays = currentStreak
    } else if (diffDays > 1) {
      currentStreak = 1
    }
  }

  const topArtists = Array.from(artistMap.values()).sort((a, b) => b.count - a.count)
  const topVenues = Array.from(venueMap.values()).sort((a, b) => b.count - a.count)

  let peakMonthIndex = 0
  let peakMonthCount = 0
  monthlyCounts.forEach((count, idx) => {
    if (count > peakMonthCount) {
      peakMonthCount = count
      peakMonthIndex = idx
    }
  })

  const filteredReviews = reviews2026.filter((r) => {
    const d = (r.date || r.createdAt || '').trim()
    return /^2026/.test(d)
  })
  const reviewCount2026 = filteredReviews.length
  const reviewLikes2026 = filteredReviews.reduce((acc, r) => acc + (r.likes || 0), 0)

  // Determine Persona
  const totalConcerts = sortedConcerts.length
  const uniqueCities = citySet.size
  const topArtistCount = topArtists[0]?.count || 0
  const largeVenueShows = sortedConcerts.filter((c) => {
    const mv = venueById.get(c.venueId) || venueByName.get(c.venueName)
    return parseCapacityNumber(mv?.capacity) >= 10000
  }).length

  let persona: WrappedPersona = PERSONAS.selectiveConnoisseur
  if (totalDistanceKm >= 350 || uniqueCities >= 3) {
    persona = PERSONAS.tourKing
  } else if (topArtistCount >= 3 || (totalConcerts >= 2 && topArtistCount / totalConcerts >= 0.6)) {
    persona = PERSONAS.superFan
  } else if (largeVenueShows >= 2 && largeVenueShows >= totalConcerts * 0.5) {
    persona = PERSONAS.stadiumChaser
  } else if (totalNotesChars >= 220) {
    persona = PERSONAS.poetChronicle
  } else if (topVenues.length >= 3 || totalConcerts >= 4) {
    persona = PERSONAS.indieSoul
  }

  const featuredSpotifyUrl = topArtists[0]?.spotifyUrl || concertSpotifyUrl || userSpotifyUrl || null

  return {
    year: WRAPPED_YEAR,
    totalConcerts,
    uniqueArtists: artistMap.size,
    uniqueVenues: venueMap.size,
    uniqueCities,
    citiesList: Array.from(citySet),
    estimatedAudienceTotal,
    totalDistanceKm,
    topArtists,
    topVenues,
    monthlyCounts,
    peakMonthIndex,
    peakMonthCount,
    firstConcert: sortedConcerts[0] || null,
    latestConcert: sortedConcerts[sortedConcerts.length - 1] || null,
    weekendRatio: datedCount > 0 ? Math.round((weekendCount / datedCount) * 100) : 0,
    maxConsecutiveDays,
    totalNotesChars,
    totalPhotos,
    photoSamples,
    featuredQuote,
    featuredSpotifyUrl,
    reviewCount2026,
    reviewLikes2026,
    persona,
    sortedConcerts,
  }
}

export const DEMO_2026_CONCERTS: Concert[] = [
  {
    id: 'demo-2026-1',
    venueId: 'taipei-dome',
    venueName: '臺北大巨蛋',
    venueCity: '台北',
    artist: '五月天 Mayday',
    concertName: '回到那一天 25週年巡迴演唱會',
    date: '2026-01-18',
    seat: 'B1 看台 112 區',
    notes: '四萬人一起打開手機燈海唱〈倔強〉的時候真的起雞皮疙瘩，2026 第一場就哭到不行！',
    media: [],
    createdAt: '2026-01-19T10:00:00.000Z',
  },
  {
    id: 'demo-2026-2',
    venueId: 'taipei-arena',
    venueName: '臺北小巨蛋',
    venueCity: '台北',
    artist: '告五人 Accusefive',
    concertName: '宇宙的有趣 2026 安可場',
    date: '2026-04-11',
    seat: '紅2B區',
    notes: '〈披星戴月的想你〉全場大合唱太好聽了，燈光設計超級浪漫。',
    media: [],
    createdAt: '2026-04-12T08:00:00.000Z',
  },
  {
    id: 'demo-2026-3',
    venueId: 'kaohsiung-natl',
    venueName: '高雄國家體育場',
    venueCity: '高雄',
    artist: '五月天 Mayday',
    concertName: '高雄世運夏日加場',
    date: '2026-07-18',
    seat: '搖滾 A2 區',
    notes: '特別搭高鐵南下高雄世運！雖然超熱但煙火一放出來全部值得了。',
    media: [],
    createdAt: '2026-07-19T09:00:00.000Z',
  },
  {
    id: 'demo-2026-4',
    venueId: 'kaohsiung-music-center',
    venueName: '高雄流行音樂中心',
    venueCity: '高雄',
    artist: '落日飛車 Sunset Rollercoaster',
    concertName: '海風微醺專場',
    date: '2026-07-19',
    seat: '一樓站區',
    notes: '週末高雄連看兩天！海音館的音場超清晰，吹著港邊海風散場太幸福。',
    media: [],
    createdAt: '2026-07-20T12:00:00.000Z',
  },
  {
    id: 'demo-2026-5',
    venueId: 'legacy-taichung',
    venueName: 'Legacy Taichung',
    venueCity: '台中',
    artist: '草東沒有派對',
    concertName: '瓦合巡迴台中場',
    date: '2026-10-03',
    seat: '站席前排',
    notes: '近距離被吉他音牆轟炸，全場一起吶喊的瞬間壓力全消！',
    media: [],
    createdAt: '2026-10-04T11:00:00.000Z',
  },
  {
    id: 'demo-2026-6',
    venueId: 'taipei-dome',
    venueName: '臺北大巨蛋',
    venueCity: '台北',
    artist: '五月天 Mayday',
    concertName: '歲末感恩特別場',
    date: '2026-11-28',
    seat: 'L2 看台 208 區',
    notes: '今年第三次見面，完美的 2026 壓軸收尾！明年還要繼續看爆現場。',
    media: [],
    createdAt: '2026-11-29T09:00:00.000Z',
  },
]

export interface WrappedPosterTheme {
  id: string
  nameZh: string
  nameEn: string
  bgStart: string
  bgMid: string
  bgEnd: string
  accent: string
  accentAlt: string
  cardBg: string
  textMain: string
  textMuted: string
}

export const WRAPPED_POSTER_THEMES: WrappedPosterTheme[] = [
  {
    id: 'lime',
    nameZh: '電光萊姆',
    nameEn: 'Electric Lime',
    bgStart: '#0b0e14',
    bgMid: '#132418',
    bgEnd: '#090b10',
    accent: '#b8ff29',
    accentAlt: '#00e5ff',
    cardBg: 'rgba(255, 255, 255, 0.07)',
    textMain: '#ffffff',
    textMuted: 'rgba(255, 255, 255, 0.68)',
  },
  {
    id: 'neon',
    nameZh: '霓虹粉紫',
    nameEn: 'Neon Magenta',
    bgStart: '#170720',
    bgMid: '#2d0c3d',
    bgEnd: '#0d0618',
    accent: '#ff3b9a',
    accentAlt: '#ffd60a',
    cardBg: 'rgba(255, 255, 255, 0.08)',
    textMain: '#ffffff',
    textMuted: 'rgba(255, 255, 255, 0.72)',
  },
  {
    id: 'sunset',
    nameZh: '熾熱橘金',
    nameEn: 'Blazing Sunset',
    bgStart: '#1b0b08',
    bgMid: '#3a160c',
    bgEnd: '#12080a',
    accent: '#ff6b2b',
    accentAlt: '#ffd60a',
    cardBg: 'rgba(255, 255, 255, 0.08)',
    textMain: '#ffffff',
    textMuted: 'rgba(255, 255, 255, 0.72)',
  },
  {
    id: 'cobalt',
    nameZh: '午夜湛藍',
    nameEn: 'Midnight Cobalt',
    bgStart: '#060c1f',
    bgMid: '#0f2354',
    bgEnd: '#070b18',
    accent: '#38bdf8',
    accentAlt: '#c084fc',
    cardBg: 'rgba(255, 255, 255, 0.08)',
    textMain: '#ffffff',
    textMuted: 'rgba(255, 255, 255, 0.72)',
  },
]

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let trimmed = text
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1)
  }
  return `${trimmed}…`
}

export function renderWrappedPosterCanvas(
  stats: Wrapped2026Stats,
  userName: string,
  theme: WrappedPosterTheme,
  lang: string = 'zh-TW'
): HTMLCanvasElement {
  const isZh = lang === 'zh-TW'
  const W = 1080
  const H = 1920
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const fontStack = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, -apple-system, sans-serif'

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, theme.bgStart)
  grad.addColorStop(0.5, theme.bgMid)
  grad.addColorStop(1, theme.bgEnd)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Kinetic decorative orbs
  const orb1 = ctx.createRadialGradient(W * 0.85, H * 0.14, 10, W * 0.85, H * 0.14, 480)
  orb1.addColorStop(0, `${theme.accent}44`)
  orb1.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = orb1
  ctx.fillRect(0, 0, W, H)

  const orb2 = ctx.createRadialGradient(W * 0.12, H * 0.78, 10, W * 0.12, H * 0.78, 520)
  orb2.addColorStop(0, `${theme.accentAlt}38`)
  orb2.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = orb2
  ctx.fillRect(0, 0, W, H)

  // Subtle decorative stripe lines (Spotify Wrapped kinetic ribbon vibe)
  ctx.save()
  ctx.strokeStyle = `${theme.accent}24`
  ctx.lineWidth = 3
  for (let i = 0; i < 6; i++) {
    ctx.beginPath()
    ctx.arc(W * 0.96, H * 0.08, 150 + i * 48, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()

  // Top Pill Badge
  ctx.save()
  drawRoundedRect(ctx, 72, 86, 360, 56, 28)
  ctx.fillStyle = `${theme.accent}26`
  ctx.fill()
  ctx.strokeStyle = `${theme.accent}88`
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = theme.accent
  ctx.font = `800 24px ${fontStack}`
  ctx.textBaseline = 'middle'
  ctx.fillText('2026 CONCERT WRAPPED', 102, 115)
  ctx.restore()

  // Main Headline
  ctx.fillStyle = theme.textMain
  ctx.font = `900 76px ${fontStack}`
  ctx.textBaseline = 'top'
  const displayName = userName?.trim() || (isZh ? '樂迷' : 'Concert Fan')
  ctx.fillText(truncateText(ctx, `${displayName}`, 930), 72, 178)

  ctx.fillStyle = theme.accent
  ctx.font = `900 54px ${fontStack}`
  ctx.fillText(isZh ? '的 2026 追星年度回顧' : '’s 2026 Live Recap', 72, 272)

  // Persona Card
  drawRoundedRect(ctx, 72, 370, 936, 176, 32)
  ctx.fillStyle = theme.cardBg
  ctx.fill()
  ctx.strokeStyle = `${theme.accent}66`
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = theme.accent
  ctx.font = `700 24px ${fontStack}`
  ctx.fillText(isZh ? '年度追星人格' : '2026 CONCERT PERSONA', 112, 404)

  ctx.fillStyle = theme.textMain
  ctx.font = `900 56px ${fontStack}`
  ctx.fillText(
    truncateText(ctx, isZh ? stats.persona.titleZh : stats.persona.titleEn, 850),
    112,
    444
  )

  // Big KPI Grid (2x2)
  const kpis = [
    {
      value: `${stats.totalConcerts}`,
      unit: isZh ? '場' : 'shows',
      label: isZh ? '2026 進場總數' : 'Shows in 2026',
    },
    {
      value: `${stats.uniqueVenues}`,
      unit: isZh ? '座' : 'venues',
      label: isZh ? '解鎖台灣場館' : 'Venues Unlocked',
    },
    {
      value: `${stats.uniqueCities}`,
      unit: isZh ? '市' : 'cities',
      label: isZh ? '足跡跨越縣市' : 'Cities Explored',
    },
    {
      value: stats.totalDistanceKm > 0 ? `${stats.totalDistanceKm.toLocaleString()}` : `${stats.uniqueArtists}`,
      unit: stats.totalDistanceKm > 0 ? 'km' : isZh ? '組' : 'acts',
      label:
        stats.totalDistanceKm > 0
          ? isZh
            ? '南北奔波里程'
            : 'Distance Traveled'
          : isZh
            ? '看過藝人組數'
            : 'Unique Artists',
    },
  ]

  const boxW = 452
  const boxH = 186
  const gap = 32
  const gridTop = 582

  kpis.forEach((k, idx) => {
    const col = idx % 2
    const row = Math.floor(idx / 2)
    const x = 72 + col * (boxW + gap)
    const y = gridTop + row * (boxH + gap)

    drawRoundedRect(ctx, x, y, boxW, boxH, 28)
    ctx.fillStyle = theme.cardBg
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = idx % 2 === 0 ? theme.accent : theme.accentAlt
    ctx.font = `900 72px ${fontStack}`
    ctx.fillText(k.value, x + 36, y + 32)
    const valW = ctx.measureText(k.value).width
    ctx.font = `700 28px ${fontStack}`
    ctx.fillStyle = theme.textMuted
    ctx.fillText(k.unit, x + 48 + valW, y + 68)

    ctx.fillStyle = theme.textMuted
    ctx.font = `600 26px ${fontStack}`
    ctx.fillText(k.label, x + 36, y + 128)
  })

  // Bottom Split: Left = Top Artists + Top Venue, Right = Mini Taiwan Footprint Map
  const splitTop = 1022
  const leftW = 576
  const rightX = 72 + leftW + 28
  const rightW = 936 - leftW - 28
  const splitH = 684

  // Left card: Top Artists & Top Venue
  drawRoundedRect(ctx, 72, splitTop, leftW, splitH, 32)
  ctx.fillStyle = theme.cardBg
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = theme.accent
  ctx.font = `800 26px ${fontStack}`
  ctx.fillText(isZh ? 'TOP ARTISTS · 本命排行' : 'TOP ARTISTS 2026', 108, splitTop + 38)

  const top3 = stats.topArtists.slice(0, 4)
  top3.forEach((artist, i) => {
    const rowY = splitTop + 98 + i * 94
    ctx.fillStyle = i === 0 ? theme.accent : theme.textMuted
    ctx.font = `900 38px ${fontStack}`
    ctx.fillText(`0${i + 1}`, 108, rowY)

    ctx.fillStyle = theme.textMain
    ctx.font = `800 34px ${fontStack}`
    ctx.fillText(truncateText(ctx, artist.name, 340), 178, rowY)

    ctx.fillStyle = theme.textMuted
    ctx.font = `600 24px ${fontStack}`
    ctx.fillText(isZh ? `${artist.count} 場現場` : `${artist.count} shows`, 178, rowY + 44)
  })

  // Divider inside left card
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(108, splitTop + 492)
  ctx.lineTo(72 + leftW - 36, splitTop + 492)
  ctx.stroke()

  ctx.fillStyle = theme.accentAlt
  ctx.font = `800 24px ${fontStack}`
  ctx.fillText(isZh ? 'TOP VENUE · 最常報到場館' : 'TOP VENUE 2026', 108, splitTop + 520)

  const topVenue = stats.topVenues[0]
  ctx.fillStyle = theme.textMain
  ctx.font = `800 34px ${fontStack}`
  ctx.fillText(
    truncateText(ctx, topVenue ? topVenue.venueName : '—', 495),
    108,
    splitTop + 562
  )
  ctx.fillStyle = theme.textMuted
  ctx.font = `600 24px ${fontStack}`
  ctx.fillText(
    topVenue
      ? isZh
        ? `${topVenue.city} · 共造訪 ${topVenue.count} 次`
        : `${topVenue.city} · ${topVenue.count} visits`
      : '',
    108,
    splitTop + 612
  )

  // Right card: Glowing Mini Taiwan Map
  drawRoundedRect(ctx, rightX, splitTop, rightW, splitH, 32)
  ctx.fillStyle = theme.cardBg
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = theme.accentAlt
  ctx.font = `800 24px ${fontStack}`
  ctx.fillText(isZh ? '台灣追星足跡' : 'TAIWAN MAP', rightX + 32, splitTop + 38)

  // Draw Taiwan paths scaled into right box
  // Mainland Taiwan bounds in TAIWAN_PATHS: roughly x [285..620], y [190..775]
  ctx.save()
  ctx.beginPath()
  drawRoundedRect(ctx, rightX + 12, splitTop + 82, rightW - 24, splitH - 120, 20)
  ctx.clip()

  const mapScale = 0.84
  const offsetX = rightX + rightW / 2 - 455 * mapScale
  const offsetY = splitTop + 84 + (splitH - 120) / 2 - 485 * mapScale

  ctx.translate(offsetX, offsetY)
  ctx.scale(mapScale, mapScale)

  Object.entries(TAIWAN_PATHS).forEach(([key, pathStr]) => {
    if (key === 'Kinmen' || key === 'Lienchiang') return
    try {
      const p = new Path2D(pathStr)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.fill(p)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
      ctx.lineWidth = 1.6
      ctx.stroke(p)
    } catch {
      // Ignore if Path2D fails
    }
  })

  // Draw glowing dots for visited venues
  stats.topVenues.forEach((v) => {
    if (typeof v.x === 'number' && typeof v.y === 'number') {
      const glow = ctx.createRadialGradient(v.x, v.y, 2, v.x, v.y, 26)
      glow.addColorStop(0, theme.accent)
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(v.x, v.y, 26, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(v.x, v.y, 7.5, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = theme.accent
      ctx.lineWidth = 3.5
      ctx.stroke()
    }
  })
  ctx.restore()

  // Footer Branding
  ctx.fillStyle = theme.textMuted
  ctx.font = `700 26px ${fontStack}`
  ctx.fillText(isZh ? '台灣演唱會地圖 · TAIWAN CONCERT LOG' : 'TAIWAN CONCERT LOG · 2026 WRAPPED', 72, 1776)

  ctx.fillStyle = theme.accent
  ctx.font = `800 26px ${fontStack}`
  ctx.fillText('pihai0202.github.io', 72, 1818)

  return canvas
}
