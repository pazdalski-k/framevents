import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const SITE_URL = 'https://www.framevents.fr'
const DEFAULT_ACCENT = '#d6a85f'

type VisitCardMeta = {
  card_type: string | null
  slug: string
  first_name: string | null
  last_name: string | null
  company: string | null
  job_title: string | null
  phone: string | null
  email: string | null
  website: string | null
  bio: string | null
  brand_color: string | null
  logo_url: string | null
  photo_url: string | null
  show_phone: boolean | null
  show_email: boolean | null
  show_website: boolean | null
  published: boolean | null
}

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL')
  }

  if (!supabaseServiceKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY')
  }

  return createClient(supabaseUrl, supabaseServiceKey)
}

function normalizeColor(value: string | null) {
  if (value && /^#[0-9a-fA-F]{6}$/.test(value)) {
    return value
  }
  return DEFAULT_ACCENT
}

function fullName(card: VisitCardMeta | null) {
  if (!card) return 'FramEvents Visit Card'
  const name = [card.first_name, card.last_name].filter(Boolean).join(' ').trim()
  return name || card.company || 'FramEvents Visit Card'
}

function displayWebsite(value: string | null) {
  if (!value) return ''
  return value
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/\/$/, '')
}

async function getVisitCard(slug: string): Promise<VisitCardMeta | null> {
  try {
    const supabaseAdmin = getSupabaseAdmin()

    const { data, error } = await supabaseAdmin
      .from('visit_cards')
      .select(`
        slug,
        first_name,
        last_name,
        company,
        job_title,
        phone,
        email,
        website,
        bio,
        brand_color,
        logo_url,
        photo_url,
        show_phone,
        show_email,
        show_website,
        published,
        card_type
      `)
      .eq('slug', slug)
      .maybeSingle()

    if (error || !data) {
      return null
    }

    if (data.published !== true) {
      return null
    }

    return data
  } catch {
    return null
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const card = await getVisitCard(slug)

  const title = card
    ? `${fullName(card)} | FramEvents Visit Card`
    : 'FramEvents Visit Card'

  const description = card
    ? [
        card.company,
        card.job_title,
        card.show_phone ? card.phone : null,
        card.show_email ? card.email : null,
        displayWebsite(card.show_website ? card.website : null),
        card.bio,
      ]
        .filter(Boolean)
        .join(' • ')
        .slice(0, 250)
    : 'Carte de visite digitale FramEvents.'

  const accent = normalizeColor(card?.brand_color || null)
  const pageUrl = `${SITE_URL}/card/${slug}`
  const imageUrl = `${SITE_URL}/card/${slug}/opengraph-image?v=3`

  return {
    title: 'Carte de visite',
    description: 'Ouvrir',
    robots: {
      index: Boolean(card && card.card_type !== 'pet'),
      follow: Boolean(card && card.card_type !== 'pet'),
    },

    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      title: 'Carte de visite',
      description: 'Ouvrir',
      url: pageUrl,
      siteName: 'FramEvents',
      type: 'profile',
      locale: 'fr_FR',
      images: [
        {
          url: imageUrl,
          width: 1080,
          height: 1080,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Carte de visite',
      description: 'Ouvrir',
      images: [imageUrl],
    },
    other: {
      'theme-color': accent,
    },
  }
}

export default function VisitCardLayout({
  children,
}: {
  children: ReactNode
}) {
  return children
}
