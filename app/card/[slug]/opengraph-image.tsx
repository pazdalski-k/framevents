
import { ImageResponse } from 'next/og'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const size = { width: 1080, height: 1080 }
export const contentType = 'image/png'
export const alt = 'Carte de visite'

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    return new Response('Configuration manquante', { status: 500 })
  }

  const supabase = createClient(url, key)

  const { data: card } = await supabase
    .from('visit_cards')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle()

  if (!card) {
    return new Response('Carte indisponible', { status: 404 })
  }

  const name: string =
    [card.first_name, card.last_name].filter(Boolean).join(' ')
    || card.company || 'Visit Card'

  const accent = /^#[0-9a-fA-F]{6}$/.test(card.brand_color || '')
    ? card.brand_color : '#d6a85f'

  const classic = card.theme === 'classic'
  const bg = classic ? '#f7f5f0' : '#101012'
  const fg = classic ? '#171717' : '#ffffff'
  const muted = classic ? '#555555' : '#bbbbbb'

  const source = card.photo_url || card.logo_url
  let image: string | null = null

  try {
    if (source) {
      const asset = new URL(source)
      if (
        asset.protocol === 'https:' &&
        asset.origin === new URL(url).origin &&
        asset.pathname.startsWith('/storage/v1/object/public/')
      ) {
        const response = await fetch(asset, {
          redirect: 'error',
          signal: AbortSignal.timeout(8000)
        })
        const type = response.headers.get('content-type') || ''
        if (response.ok && /^image\/(png|jpeg|webp)$/.test(type)) {
          const bytes = await response.arrayBuffer()
          if (bytes.byteLength < 8000000) {
            image = `data:${type};base64,${Buffer.from(bytes).toString('base64')}`
          }
        }
      }
    }
  } catch {}

  const rows = [
    card.show_phone && card.phone
      ? ['TELEPHONE', String(card.phone)] : null,
    card.show_email && card.email
      ? ['E-MAIL', String(card.email)] : null,
    card.show_website && card.website
      ? ['SITE WEB', String(card.website).replace(/^https?:\/\//, '')] : null,
  ].filter((v): v is string[] => Boolean(v))

  function render(picture: string | null) {
    return new ImageResponse(
      (
        <div style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          padding: 48,
          backgroundColor: bg,
          color: fg,
          flexDirection: 'column'
        }}>
          <div style={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            border: `2px solid ${accent}`,
            borderRadius: 38,
            padding: 36,
            gap: 18
          }}>

            {picture ? (
              <img src={picture} alt=""
                width={280} height={280}
                style={{
                  borderRadius: 36,
                  objectFit: card?.photo_url ? 'cover' : 'contain',
                  backgroundColor: '#ffffff',
                  border: `3px solid ${accent}`
                }}
              />
            ) : (
              <div style={{
                display: 'flex',
                width: 280,
                height: 280,
                borderRadius: 36,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: accent,
                color: '#111111',
                fontSize: 90
              }}>
                {name.split(' ').slice(0,2).map(v => v[0]).join('')}
              </div>
            )}

            <div style={{
              display: 'flex',
              fontSize: name.length > 30 ? 44 : 62,
              fontWeight: 700,
              textAlign: 'center'
            }}>
              {name.slice(0,70)}
            </div>

            {card?.company && (
              <div style={{
                display: 'flex',
                color: fg,
                fontSize: 34,
                fontWeight: 600
              }}>
                {String(card.company).slice(0,55)}
              </div>
            )}

            {card?.job_title && (
              <div style={{
                display: 'flex',
                fontSize: 30,
                color: muted
              }}>
                {String(card.job_title).slice(0,65)}
              </div>
            )}

            <div style={{
              display: 'flex',
              width: 180,
              height: 3,
              backgroundColor: accent,
              marginTop: 12,
              marginBottom: 8
            }} />

            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              width: '100%'
            }}>
              {rows.map(([label, value]) => (
                <div key={label} style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center'
                }}>
                  <div style={{
                    display: 'flex',
                    fontSize: 16,
                    letterSpacing: 2,
                    color: muted
                  }}>
                    {label}
                  </div>
                  <div style={{
                    display: 'flex',
                    fontSize: value.length > 38 ? 24 : 30
                  }}>
                    {value.slice(0,70)}
                  </div>
                </div>
              ))}
            </div>

            <div style={{
              display: 'flex',
              marginTop: 14,
              fontSize: 18,
              letterSpacing: 4,
              color: muted
            }}>
              FramEvents
            </div>

          </div>
        </div>
      ),
      size
    )
  }

  try {
    let png: ArrayBuffer
    try {
      png = await render(image).arrayBuffer()
    } catch {
      png = await render(null).arrayBuffer()
    }

    return new Response(png, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store'
      }
    })
  } catch (error) {
    console.error(error)
    return new Response('Image indisponible', { status: 500 })
  }
}
