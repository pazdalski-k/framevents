import PetActions from './PetActions'

type Pet = {
  published: boolean | null
  show_3d_promo: boolean | null
  slug: string
  first_name: string | null
  photo_url: string | null
  phone: string | null
  email: string | null
  address: string | null
  show_address: boolean | null
  show_phone: boolean | null
  show_email: boolean | null
  bio: string | null
  pet_species: string | null
  pet_breed: string | null
  pet_age: string | null
  pet_owner: string | null
  pet_secondary_phone: string | null
  pet_city: string | null
  pet_medical: string | null
  pet_behavior: string | null
  pet_lost: boolean | null
}

export default function PetCard({ pet }: { pet: Pet }) {
  const name = pet.first_name || 'Mon animal'
  const phone = pet.show_phone !== false
    ? (pet.phone || '').replace(/[^\d+]/g, '')
    : ''
  const secondary = pet.show_phone !== false
    ? (pet.pet_secondary_phone || '').replace(/[^\d+]/g, '')
    : ''
  const url = `https://www.framevents.fr/card/${encodeURIComponent(pet.slug)}`
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=12&data=${encodeURIComponent(url)}`

  const button = "block w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-center font-semibold"

  return (
    <main className="min-h-screen bg-black px-4 py-8 text-white">
      <article className="mx-auto max-w-[500px] rounded-[36px] border border-[#d6a85f]/40 bg-[#111] p-6 shadow-2xl">
        <p className="text-center text-xs font-bold tracking-[4px] text-[#d6a85f]">
          FRAMEVENTS PET NFC
        </p>

        {pet.pet_lost && (
          <div className="mt-5 rounded-2xl bg-red-700 p-4 text-center font-bold">
            ANIMAL PERDU — AIDEZ-MOI
          </div>
        )}

        <div className="mx-auto mt-7 flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center overflow-hidden rounded-full border-2 border-[#d6a85f] bg-zinc-800">
          {pet.photo_url ? (
            <img src={pet.photo_url} alt={name}
              className="h-full w-full object-cover" />
          ) : (
            <span className="text-6xl">
              {pet.pet_species === 'Chat' ? '🐈' : '🐕'}
            </span>
          )}
        </div>

        <h1 className="mt-5 break-words text-center text-4xl font-black">
          {name}
        </h1>

        <p className="mt-2 text-center text-[#d6a85f]">
          {[pet.pet_species, pet.pet_breed,
      pet.pet_age && /^\d+$/.test(pet.pet_age.trim())
        ? `${pet.pet_age} ans`
        : pet.pet_age].filter(Boolean).join(' · ')}
        </p>

        <p className="mt-5 text-center text-sm text-white/60">
          Vous m'avez trouvé ? Contactez mon propriétaire.
        </p>

        {pet.bio && (
          <p className="mt-5 whitespace-pre-wrap rounded-2xl bg-white/5 p-4 leading-relaxed">
            {pet.bio}
          </p>
        )}

        <div className="mt-6 grid gap-3">
          {phone && (
            <>
              <a href={`tel:${phone}`}
                className="block rounded-2xl bg-[#d6a85f] p-4 text-center font-bold text-black">
                📞 Appeler mon propriétaire
              </a>
              <a href={`sms:${phone}`} className={button}>
                💬 Envoyer un SMS
              </a>
            </>
          )}

          {secondary && (
            <a href={`tel:${secondary}`} className={button}>
              📞 Contact secondaire
            </a>
          )}

          {pet.show_email !== false && pet.email && (
            <a href={`mailto:${pet.email}`} className={button}>
              ✉️ Envoyer un e-mail
            </a>
          )}
        </div>

        <PetActions
          phone={phone || secondary}
          name={name}
          url={url}
          published={pet.published === true}
        />

        <section className="mt-7 space-y-4 rounded-2xl border border-white/10 p-4">
          {([
            ['Propriétaire', pet.pet_owner],
            ['Ville', pet.pet_city],
            ['Adresse', pet.show_address ? pet.address : null],
            ['Informations médicales', pet.pet_medical],
            ['Comportement', pet.pet_behavior],
          ] as const).filter(([, value]) => Boolean(value)).map(([label, value]) => (
            <div key={label}>
              <p className="text-xs uppercase tracking-wider text-[#d6a85f]">{label}</p>
              <p className="mt-1 whitespace-pre-wrap break-words">{value}</p>
            </div>
          ))}

          <p className="text-xs text-white/40">
            Cette médaille NFC ne remplace pas l’identification officielle de l’animal.
          </p>
        </section>

        <img src={qr} alt="QR code"
          width={150} height={150}
          className="mx-auto mt-7 rounded-xl bg-white p-2" />

        {pet.show_3d_promo === true && (
          <a
            href="/card/krzysz-pazdalski"
            className="mx-auto mt-5 block w-fit rounded-full border border-[#d6a85f]/40 px-5 py-2 text-sm text-[#d6a85f]"
          >
            Impression 3D
          </a>
        )}

        {!pet.published && (
          <p className="mt-4 text-center text-xs text-orange-400">
            Aperçu administrateur — fiche non publiée
          </p>
        )}

        <p className="mt-5 text-center text-xs text-white/40">
          Powered by FramEvents
        </p>
      </article>
    </main>
  )
}
