import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

export const dynamic = 'force-dynamic'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params

    const raw = await request.text()

    if (raw.length > 4000) {
      return NextResponse.json(
        { error: 'Requête trop longue.' },
        { status: 413 }
      )
    }

    const body = JSON.parse(raw)

    const { latitude, longitude, accuracy, message, consent } = body

    if (
      consent !== true ||
      typeof latitude !== 'number' ||
      !Number.isFinite(latitude) ||
      Math.abs(latitude) > 90 ||
      typeof longitude !== 'number' ||
      !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180
    ) {
      return NextResponse.json(
        { error: 'Position ou consentement invalide.' },
        { status: 400 }
      )
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    )

    const { data: card, error: cardError } = await supabase
      .from('visit_cards')
      .select('id, first_name, email, pet_alert_email_enabled')
      .eq('slug', slug)
      .eq('card_type', 'pet')
      .eq('published', true)
      .maybeSingle()

    if (cardError) {
      return NextResponse.json(
        { error: 'Service indisponible.' },
        { status: 503 }
      )
    }

    if (!card) {
      return NextResponse.json(
        { error: 'Fiche non publiée ou indisponible.' },
        { status: 404 }
      )
    }

    const note = typeof message === 'string'
      ? message.trim().slice(0, 500)
      : ''

    const precision =
      typeof accuracy === 'number' &&
      Number.isFinite(accuracy) &&
      accuracy >= 0
        ? accuracy
        : null

    const { data: sightingId, error } = await supabase.rpc(
      'register_pet_sighting',
      {
        p_card_id: card.id,
        p_latitude: latitude,
        p_longitude: longitude,
        p_accuracy: precision,
        p_message: note,
      }
    )

    if (error) {
      const limited = error.message.includes('RATE_LIMIT')

      return NextResponse.json(
        {
          error: limited
            ? 'Veuillez patienter avant un nouveau signalement.'
            : 'Impossible d’enregistrer le signalement.',
        },
        { status: limited ? 429 : 500 }
      )
    }

    let notificationSent = false

    const from = process.env.PET_EMAIL_FROM
    const key = process.env.RESEND_API_KEY

    if (key && from && card.email && card.pet_alert_email_enabled === true) {
      try {
        const resend = new Resend(key)

        const map = `https://www.google.com/maps?q=${latitude},${longitude}`

        const { error: emailError } = await resend.emails.send({
          from,
          to: card.email,
          subject: 'FramEvents PET NFC — Nouveau signalement',
          text: [
            `Animal : ${card.first_name || 'Animal'}`,
            'Une personne a signalé avoir trouvé votre animal.',
            `Date : ${new Date().toLocaleString('fr-FR', {
              timeZone: 'Europe/Paris',
            })}`,
            `Précision : ${precision === null ? 'Inconnue' : Math.round(precision) + ' m'}`,
            `Message : ${note || 'Aucun message'}`,
            `Position signalée : ${map}`,
            'Cette position est déclarée par le téléphone du déclarant.',
            'FramEvents PET NFC',
          ].join('\n'),
        })

        notificationSent = !emailError

        if (notificationSent) {
          await supabase
            .from('pet_sightings')
            .update({ notification_sent: true })
            .eq('id', sightingId)
        }
      } catch {
        notificationSent = false
      }
    }

    return NextResponse.json({
      success: true,
      notificationSent,
    })
  } catch {
    return NextResponse.json(
      { error: 'Impossible de traiter le signalement.' },
      { status: 500 }
    )
  }
}
