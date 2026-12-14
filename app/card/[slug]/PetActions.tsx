'use client'

import { useEffect, useState } from 'react'

export default function PetActions({
  phone,
  name,
  url,
  published,
}: {
  phone: string
  name: string
  url: string
  published: boolean
}) {
  const [loading, setLoading] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [reported, setReported] = useState(false)
  const [note, setNote] = useState('')
  const [coords, setCoords] = useState<{
    latitude: number
    longitude: number
    accuracy: number
  } | null>(null)
  const [position, setPosition] = useState('')
  const [message, setMessage] = useState('')

  const button =
    'block w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-center font-semibold'

  useEffect(() => {
    if (!published) return

    async function registerVisit() {
      try {
        const slug = new URL(url).pathname.split('/').pop()

        if (!slug) return

        await fetch(`/api/pet/${slug}/visit`, {
          method: 'POST',
          cache: 'no-store',
        })
      } catch {
        // La fiche reste accessible en cas d'erreur.
      }
    }

    void registerVisit()
  }, [published, url])

  function locate() {
    setMessage('')
    setPosition('')
    setCoords(null)
    setReported(false)

    if (!navigator.geolocation || !window.isSecureContext) {
      setMessage('La localisation nécessite une connexion HTTPS.')
      return
    }

    setLoading(true)

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCoords({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        })
        setPosition(
          `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`
        )
        setLoading(false)
      },
      () => {
        setMessage('Position indisponible. Vérifiez vos autorisations.')
        setLoading(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    )
  }

  async function reportSighting() {
    if (!coords || reporting || reported || !published) return

    setReporting(true)
    setMessage('')

    try {
      const slug = new URL(url).pathname.split('/').pop()

      const response = await fetch(`/api/pet/${slug}/sighting`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...coords,
          message: note,
          consent: true,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setMessage(result.error || 'Signalement impossible.')
        return
      }

      setReported(true)

      setMessage(result.notificationSent
        ? 'Signalement enregistré. Notification e-mail envoyée.'
        : 'Signalement enregistré. Vous pouvez aussi contacter le propriétaire par SMS.')
    } catch {
      setMessage('Connexion indisponible. Réessayez.')
    } finally {
      setReporting(false)
    }
  }

  function sendSMS() {
    const body = encodeURIComponent(
      `Bonjour, j’ai trouvé ${name}. Voici ma position : ${position}`
    )

    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    window.location.href = `sms:${phone}${ios ? '&' : '?'}body=${body}`
  }

  async function shareCard() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `FramEvents PET NFC - ${name}`,
          url,
        })
      } else {
        await navigator.clipboard.writeText(url)
        setMessage('Lien copié.')
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage('Le partage est indisponible.')
    }
  }

  return (
    <div className="mt-3 grid gap-3">
      {(phone || published) && (
        <>
          <button
            type="button"
            onClick={locate}
            disabled={loading}
            className={button}
          >
            {loading
              ? 'Recherche de votre position...'
              : '📍 Partager ma position'}
          </button>

          {position && (
            <div className="space-y-3 rounded-2xl border border-[#d6a85f]/40 p-4">
              <p className="text-sm text-white/70">
                Choisissez comment transmettre votre position.
              </p>

              <a
                href={position}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center text-[#d6a85f]"
              >
                Vérifier ma position
              </a>

              {published && (
                <>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={500}
                    placeholder="Message facultatif au propriétaire"
                    className="w-full rounded-xl border border-white/15 bg-black p-3 text-white"
                  />

                  <p className="text-xs text-white/60">
                    En envoyant ce signalement, vous acceptez
                    l’enregistrement de cette position et sa transmission
                    au propriétaire et à FramEvents.
                  </p>

                  <button
                    type="button"
                    onClick={reportSighting}
                    disabled={reporting || reported}
                    className="w-full rounded-xl bg-[#d6a85f] p-4 font-bold text-black disabled:opacity-50"
                  >
                    {reported ? 'Signalement enregistré' : reporting
                      ? 'Envoi en cours...'
                      : 'Envoyer le signalement'}
                  </button>
                </>
              )}

              {phone && <button
                type="button"
                onClick={sendSMS}
                className="w-full rounded-xl bg-[#d6a85f] p-3 font-bold text-black"
              >
                Envoyer la position par SMS
              </button>}

              <button
                type="button"
                onClick={() => setPosition('')}
                className={button}
              >
                Annuler
              </button>
            </div>
          )}
        </>
      )}

      {published && (
        <button
          type="button"
          onClick={shareCard}
          className={button}
        >
          Partager cette fiche
        </button>
      )}

      {message && (
        <p role="status" className="text-center text-sm text-white/60">
          {message}
        </p>
      )}
    </div>
  )
}
