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

    const adminToken = process.env.ADMIN_SESSION_TOKEN

    if (
      adminToken &&
      request.cookies.get('framevents_admin_session')?.value === adminToken
    ) {
      return NextResponse.json({ success: true, preview: true })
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
      .select('id, first_name, pet_species, pet_lost')
      .eq('slug', slug)
      .eq('card_type', 'pet')
      .eq('published', true)
      .maybeSingle()

    if (cardError) {
      return NextResponse.json(
        { success: false },
        { status: 503 }
      )
    }

    if (!card) {
      return NextResponse.json(
        { success: false },
        { status: 404 }
      )
    }

    const { data: registered, error } = await supabase.rpc(
      'register_pet_visit',
      { p_card_id: card.id }
    )

    if (error) {
      return NextResponse.json(
        { success: false },
        { status: 500 }
      )
    }

    if (!registered) {
      return NextResponse.json({ success: true })
    }

    const key = process.env.RESEND_API_KEY
    const from = process.env.PET_EMAIL_FROM
    const to = process.env.PET_ADMIN_EMAIL

    if (key && from && to) {
      const resend = new Resend(key)

      const { error: mailError } = await resend.emails.send({
        from,
        to,
        subject: `PET NFC — Fiche consultée : ${card.first_name || 'Animal'}`,
        text: [
          'FRAMEVENTS PET NFC',
          '',
          `Animal : ${card.first_name || 'Animal'}`,
          `Espèce : ${card.pet_species || 'Non précisée'}`,
          `Statut : ${card.pet_lost ? 'ANIMAL PERDU' : 'Normal'}`,
          `Date : ${new Date().toLocaleString('fr-FR', {
            timeZone: 'Europe/Paris',
          })}`,
          '',
          'La fiche numérique de cet animal a été consultée.',
          'Aucune position GPS n’a été transmise.',
          '',
          `Fiche : https://www.framevents.fr/card/${encodeURIComponent(slug)}`,
        ].join('\n'),
      })

      if (mailError) {
        console.error('PET visit notification failed')
      }
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json(
      { success: false },
      { status: 500 }
    )
  }
}
