import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

function escapeVCard(value: string | null | undefined) {
  return (value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'Server configuration error' },
      { status: 500 }
    )
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  const { data: card, error } = await supabase
    .from('visit_cards')
    .select(`
      slug,
      first_name,
      last_name,
      company,
      job_title,
      phone,
      email,
      address,
      website,
      linkedin,
      instagram,
      facebook,
      photo_url,
      logo_url,
      show_phone,
      show_email,
      show_address,
      show_website,
      show_linkedin,
      show_instagram,
      show_facebook
    `)
    .eq('slug', slug)
    .eq('published', true)
    .eq('card_type', 'person')
    .single()

  if (error || !card) {
    return NextResponse.json(
      { error: 'Visit Card not found' },
      { status: 404 }
    )
  }

  const fullName =
    [card.first_name, card.last_name]
      .filter(Boolean)
      .join(' ') ||
    card.company ||
    'Contact'

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCard(card.last_name)};${escapeVCard(card.first_name)};;;`,
    `FN:${escapeVCard(fullName)}`,
  ]

  if (card.company) {
    lines.push(`ORG:${escapeVCard(card.company)}`)
  }

  if (card.job_title) {
    lines.push(`TITLE:${escapeVCard(card.job_title)}`)
  }

  if (card.show_phone && card.phone) {
    lines.push(`TEL;TYPE=CELL:${escapeVCard(card.phone)}`)
  }

  if (card.show_email && card.email) {
    lines.push(`EMAIL;TYPE=INTERNET:${escapeVCard(card.email)}`)
  }

  if (card.show_address && card.address) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVCard(card.address)};;;;`)
  }

  if (card.show_website && card.website) {
    lines.push(`URL:${escapeVCard(card.website)}`)
  }

  if (card.show_linkedin && card.linkedin) {
    lines.push(
      `X-SOCIALPROFILE;TYPE=linkedin:${escapeVCard(card.linkedin)}`
    )
  }

  if (card.show_instagram && card.instagram) {
    lines.push(
      `X-SOCIALPROFILE;TYPE=instagram:${escapeVCard(card.instagram)}`
    )
  }

  if (card.show_facebook && card.facebook) {
    lines.push(
      `X-SOCIALPROFILE;TYPE=facebook:${escapeVCard(card.facebook)}`
    )
  }

  // Embed profile photo or company logo
  for (const imageUrl of [card.photo_url, card.logo_url]) {
    if (!imageUrl) continue

    try {
      const image = new URL(imageUrl)
      const storage = new URL(url)

      if (
        image.protocol !== 'https:' ||
        image.origin !== storage.origin ||
        !image.pathname.startsWith(
          '/storage/v1/object/public/visit-card-assets/'
        )
      ) continue

      const response = await fetch(image, {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      })

      if (!response.ok) continue

      const source = Buffer.from(
        await response.arrayBuffer()
      )

      if (
        source.length === 0 ||
        source.length > 5 * 1024 * 1024
      ) continue

      const sharp = (await import('sharp')).default

      const photo = await sharp(source, {
        limitInputPixels: 25000000,
      })
        .rotate()
        .resize(400, 400, {
          fit: imageUrl === card.photo_url
            ? 'cover'
            : 'contain',
          background: '#ffffff',
        })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 80 })
        .toBuffer()

      const property =
        'PHOTO;ENCODING=b;TYPE=JPEG:' +
        photo.toString('base64')

      const folded = [property.slice(0, 75)]

      for (let i = 75; i < property.length; i += 74) {
        folded.push(' ' + property.slice(i, i + 74))
      }

      lines.push(folded.join('\r\n'))
      break
    } catch {
      // Contact remains available without a photo.
    }
  }

  lines.push('END:VCARD')

  const vcard = lines.join('\r\n') + '\r\n'

  return new NextResponse(vcard, {
    status: 200,
    headers: {
      'Content-Type': 'text/x-vcard; charset=utf-8',
      'Content-Disposition': `inline; filename="${slug}.vcf"`,
      'Cache-Control': 'no-store',
    },
  })
}
