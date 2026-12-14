import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function PetSightingsPage() {
  const store = await cookies()
  const token = process.env.ADMIN_SESSION_TOKEN

  if (!token || store.get('framevents_admin_session')?.value !== token) {
    redirect('/admin/login')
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

  const { data, error } = await supabase
    .from('pet_sightings')
    .select('*, visit_cards(first_name, slug)')
    .order('created_at', { ascending: false })
    .limit(100)

  const { data: visits, error: visitsError } = await supabase
    .from('pet_visits')
    .select('id, created_at, visit_cards(first_name, slug, photo_url, pet_lost)')
    .order('created_at', { ascending: false })
    .limit(100)

  return (
    <main className="min-h-screen bg-black p-5 text-white">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs tracking-[4px] text-[#d6a85f]">
          FRAMEVENTS PET NFC
        </p>

        <h1 className="mt-4 text-3xl font-bold">
          Centre de suivi PET NFC
        </h1>

        <Link
          href="/admin/visit-cards"
          className="mt-4 inline-block text-[#d6a85f]"
        >
          ← Retour aux cartes
        </Link>

        <nav className="mt-6 grid grid-cols-2 gap-3">
          <a href="#consultations"
            className="rounded-2xl bg-[#d6a85f] p-4 text-center font-bold text-black">
            NFC / QR
          </a>
          <a href="#gps"
            className="rounded-2xl border border-[#d6a85f]/40 p-4 text-center font-bold">
            GPS
          </a>
        </nav>

        <section id="consultations" className="mt-8 scroll-mt-6">
          <h2 className="text-2xl font-bold">
            Historique des consultations
          </h2>

          <p className="mt-2 text-sm text-white/50">
            Ouvertures enregistrées : {visits?.length || 0}
            {' — 100 dernières consultations maximum'}
          </p>

          {visitsError && (
            <p className="mt-4 text-red-400">
              Impossible de charger les consultations.
            </p>
          )}

          {!visitsError && !visits?.length && (
            <p className="mt-4 rounded-2xl bg-zinc-900 p-5">
              Aucune consultation enregistrée.
            </p>
          )}

          <div className="mt-4 grid gap-3">
            {visits?.map((row) => {
              const pet = Array.isArray(row.visit_cards)
                ? row.visit_cards[0]
                : row.visit_cards

              return (
                <article key={row.id}
                  className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#111] p-4">

                  {pet?.photo_url ? (
                    <img src={pet.photo_url}
                      alt={pet.first_name || 'Animal'}
                      className="h-16 w-16 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="text-3xl">🐾</span>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-xl font-bold">
                      {pet?.first_name || 'Animal'}
                    </p>

                    <p className="mt-1 text-sm text-white/60">
                      {new Date(row.created_at).toLocaleString('fr-FR', {
                        timeZone: 'Europe/Paris',
                      })}
                    </p>

                    <p className="mt-1 text-xs text-[#d6a85f]">
                      Consultation NFC / QR
                    </p>

                    {pet?.pet_lost && (
                      <p className="mt-1 text-sm font-bold text-red-400">
                        ANIMAL PERDU
                      </p>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <h2 id="gps" className="mt-12 scroll-mt-6 text-2xl font-bold">
          Signalements GPS
        </h2>

        {error && (
          <p className="mt-6 text-red-400">
            Impossible de charger les signalements.
          </p>
        )}

        {!error && !data?.length && (
          <p className="mt-8 rounded-2xl bg-zinc-900 p-6">
            Aucun signalement pour le moment.
          </p>
        )}

        <div className="mt-8 grid gap-4">
          {data?.map((row) => (
            <article
              key={row.id}
              className="rounded-3xl border border-white/10 bg-[#111] p-5"
            >
              <h2 className="text-2xl font-bold">
                {row.visit_cards?.first_name || 'Animal'}
              </h2>

              <p className="mt-2 text-white/60">
                {new Date(row.created_at).toLocaleString('fr-FR', {
                  timeZone: 'Europe/Paris',
                })}
              </p>

              <p className="mt-2">
                Précision : {row.accuracy_m === null
                  ? 'Inconnue'
                  : `${Math.round(row.accuracy_m)} m`}
              </p>

              <p className="mt-3 whitespace-pre-wrap break-words">
                {row.finder_message}
              </p>

              <p className="mt-3 text-sm text-[#d6a85f]">
                {row.notification_sent
                  ? 'Notification e-mail envoyée'
                  : 'Notification e-mail non envoyée'}
              </p>

              <a
                href={`https://www.google.com/maps?q=${row.latitude},${row.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 block rounded-xl bg-[#d6a85f] p-3 text-center font-bold text-black"
              >
                Voir sur Google Maps
              </a>
            </article>
          ))}
        </div>
      </div>
    </main>
  )
}
