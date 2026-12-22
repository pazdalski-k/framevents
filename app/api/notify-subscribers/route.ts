import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const token = process.env.ADMIN_SESSION_TOKEN
    if (!token || request.cookies.get('framevents_admin_session')?.value !== token) {
      return NextResponse.json({ success: false, error: 'Non autorisé' }, { status: 401 })
    }

    const resendApiKey = process.env.RESEND_API_KEY
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    const from = process.env.RESEND_FROM_EMAIL

    if (!resendApiKey || !from) {
      return NextResponse.json(
        { success: false, error: 'Configuration Resend manquante (RESEND_API_KEY / RESEND_FROM_EMAIL)' },
        { status: 500 }
      )
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json(
        { success: false, error: 'Missing Supabase config' },
        { status: 500 }
      )
    }

    const resend = new Resend(resendApiKey)

    const supabaseAdmin = createClient(
      supabaseUrl,
      supabaseServiceKey
    )

    const body = await request.json()
    const { eventId } = body

    if (!eventId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing eventId',
        },
        { status: 400 }
      )
    }

    const { data: event, error: eventError } =
      await supabaseAdmin
        .from('events')
        .select('id, title, date, location')
        .eq('id', eventId)
        .single()

    if (eventError || !event) {
      return NextResponse.json({
        success: false,
        error: 'Event not found',
      })
    }

    const { data: subscribers, error: subscribersError } =
      await supabaseAdmin
        .from('event_notifications')
        .select('id, email')
        .eq('event_id', eventId)
        .eq('notified', false)

    if (subscribersError) {
      return NextResponse.json({
        success: false,
        error: subscribersError.message,
      })
    }

    if (!subscribers || subscribers.length === 0) {
      return NextResponse.json({
        success: true,
        sent: 0,
      })
    }

    const galleryUrl = `https://www.framevents.fr/event/${eventId}`

    let sent = 0
    let failed = 0
    let unrecorded = 0

    for (const subscriber of subscribers) {
      let accepted = false
      try {
      const { data, error } = await resend.emails.send({
        from,
        to: subscriber.email,
        subject: 'FramEvents – Gallery ready / Galerie disponible',
        html: `
          <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
            <h2>FramEvents</h2>

            <p><strong>🇫🇷 Français</strong></p>
            <p>Bonjour,</p>
            <p>
              Les photos de l’événement <strong>${event.title}</strong> sont maintenant disponibles.
            </p>
            <p>Vous pouvez accéder à la galerie ici :</p>
            <p>
              <a href="${galleryUrl}" style="display:inline-block;background:#000;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;">
                Voir la galerie
              </a>
            </p>

            <hr style="margin: 24px 0; border: none; border-top: 1px solid #ddd;" />

            <p><strong>🇬🇧 English</strong></p>
            <p>Hello,</p>
            <p>
              The photos from <strong>${event.title}</strong> are now available.
            </p>
            <p>You can access the gallery here:</p>
            <p>
              <a href="${galleryUrl}" style="display:inline-block;background:#000;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;">
                View gallery
              </a>
            </p>

            <hr style="margin: 24px 0; border: none; border-top: 1px solid #ddd;" />

            <p style="font-size: 14px; color: #555;">
              FramEvents<br />
              Krzysztof Pazdalski
            </p>
          </div>
        `,
      }, { idempotencyKey: `gallery-ready/${subscriber.id}` })

      if (error || !data?.id) {
        failed++
        continue
      }

      accepted = true
      sent++
      const { error: updateError } = await supabaseAdmin
        .from('event_notifications')
        .update({ notified: true })
        .eq('id', subscriber.id)

      if (updateError) unrecorded++
      } catch {
        if (accepted) unrecorded++
        else failed++
      }
    }

    return NextResponse.json({
      success: failed === 0 && unrecorded === 0,
      sent,
      failed,
      unrecorded,
      error: failed || unrecorded
        ? `Acceptés par Resend : ${sent}. En échec : ${failed}. Statut non enregistré : ${unrecorded}.`
        : undefined,
    })
  } catch (error) {
    console.log('NOTIFY SUBSCRIBERS ERROR:', error)

    return NextResponse.json({
      success: false,
      error: 'Server error',
    })
  }
}