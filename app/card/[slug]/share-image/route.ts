import { ImageResponse } from 'next/og'
import { createClient } from '@supabase/supabase-js'
import { createElement as h } from 'react'
import type { CSSProperties, ReactNode } from 'react'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SITE = 'https://www.framevents.fr'

function box(style: CSSProperties, ...children: ReactNode[]) {
  return h('div', { style: { display: 'flex', ...style } }, ...children)
}

async function loadImage(url: string | null, origin: string) {
  if (!url) return null
  try {
    const u = new URL(url)
    if (u.origin !== origin || u.protocol !== 'https:') return null
    if (origin !== 'https://api.qrserver.com' &&
        !u.pathname.startsWith('/storage/v1/object/public/')) return null

    const r = await fetch(u, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    })

    if (!r.ok) return null
    const type = r.headers.get('content-type')?.split(';')[0]
    if (!type || !['image/png', 'image/jpeg', 'image/webp'].includes(type)) return null
    const bytes = await r.arrayBuffer()
    if (bytes.byteLength > 8000000) return null
    return `data:${type};base64,${Buffer.from(bytes).toString('base64')}`
  } catch {
    return null
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return new Response('Configuration manquante', { status: 500 })

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const { data: c } = await supabase
    .from('visit_cards')
    .select('slug,first_name,last_name,company,job_title,phone,email,website,photo_url,logo_url,theme,brand_color,show_phone,show_email,show_website')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle()

  if (!c) return new Response('Carte indisponible', { status: 404 })

  const name: string = ([c.first_name, c.last_name].filter(Boolean).join(' ') ||
    c.company || 'FramEvents').slice(0, 65)

  const accent = /^#[0-9a-fA-F]{6}$/.test(c.brand_color || '')
    ? c.brand_color : '#d6a85f'

  const classic = c.theme === 'classic'
  const bg = classic ? '#f5f2eb' : '#101014'
  const fg = classic ? '#161616' : '#ffffff'
  const muted = classic ? '#555555' : '#bcbcbc'

  const cardUrl = `${SITE}/card/${encodeURIComponent(slug)}`
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=20&data=${encodeURIComponent(cardUrl)}`

  const [photo, logo, qr] = await Promise.all([
    loadImage(c.photo_url, new URL(url).origin),
    loadImage(c.logo_url, new URL(url).origin),
    loadImage(qrUrl, 'https://api.qrserver.com'),
  ])

  const rows = [
    c.show_phone && c.phone ? ['TELEPHONE', c.phone] : null,
    c.show_email && c.email ? ['E-MAIL', c.email] : null,
    c.show_website && c.website ? ['SITE WEB', c.website.replace(/^https?:\/\//, '')] : null,
  ].filter((v): v is string[] => Boolean(v))

  const company = (c.company || '').slice(0, 70)
  const jobTitle = (c.job_title || '').slice(0, 75)

  function render(image: string | null, smallLogo: string | null) {
    return new ImageResponse(
      box({
        width: '100%', height: '100%', backgroundColor: bg,
        color: fg, padding: 64, flexDirection: 'column'
      },
        box({
          flex: 1, padding: 48, border: `2px solid ${accent}`,
          borderRadius: 40, flexDirection: 'column',
          justifyContent: 'space-between'
        },
          box({
            justifyContent: 'space-between', alignItems: 'center'
          },
            box({ fontSize: 23, letterSpacing: 3, color: muted },
              'CARTE DE VISITE'),
            smallLogo ? h('img', {
              src: smallLogo, width: 90, height: 90,
              style: { objectFit: 'contain', backgroundColor: '#ffffff', borderRadius: 12 }
            }) : null
          ),

          box({
            flexDirection: 'column', alignItems: 'center', gap: 18
          },
            image ? h('img', {
              src: image, width: 250, height: 250,
              style: {
                borderRadius: 36, objectFit: photo ? 'cover' : 'contain',
                backgroundColor: '#ffffff', border: `4px solid ${accent}`
              }
            }) : box({
              width: 220, height: 220, borderRadius: 36,
              backgroundColor: accent, color: '#111111',
              alignItems: 'center', justifyContent: 'center', fontSize: 76
            }, name.split(' ').map(v => v[0]).slice(0,2).join('')),

            box({
              fontSize: name.length > 32 ? 42 : 56,
              fontWeight: 700, textAlign: 'center', justifyContent: 'center'
            }, name),

            box({
              fontSize: 28, color: muted, textAlign: 'center'
            }, company),

            box({
              fontSize: 26, color: muted, textAlign: 'center'
            }, jobTitle)
          ),

          box({ height: 3, backgroundColor: accent }),

          box({ flexDirection: 'column', gap: 17 },
            ...rows.map(([label, value]) =>
              box({ flexDirection: 'column', gap: 5 },
                box({ fontSize: 17, color: muted, letterSpacing: 2 }, label),
                box({ fontSize: 30, color: fg }, value.slice(0, 80))
              )
            )
          ),

          box({
            alignItems: 'center', justifyContent: 'space-between', gap: 28
          },
            box({ flex: 1, flexDirection: 'column', gap: 12 },
              box({ fontSize: 32, fontWeight: 700 }, 'Restons en contact'),
              box({ fontSize: 22, color: muted },
                'Ouvrez ma carte digitale'),
              box({ fontSize: 18, color: fg },
                `framevents.fr/card/${slug}`)
            ),
            qr ? h('img', {
              src: qr, width: 235, height: 235,
              style: { backgroundColor: '#ffffff' }
            }) : null
          ),

          box({
            justifyContent: 'center', fontSize: 19, color: muted
          }, 'Powered by FramEvents')
        )
      ),
      { width: 1080, height: 1440 }
    )
  }

  try {
    let png: ArrayBuffer
    try {
      png = await render(photo || logo, photo ? logo : null).arrayBuffer()
    } catch {
      png = await render(null, null).arrayBuffer()
    }

    return new Response(png, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store'
      }
    })
  } catch (error) {
    console.error('Share image generation failed', error)
    return new Response('Image indisponible', { status: 500 })
  }
}
