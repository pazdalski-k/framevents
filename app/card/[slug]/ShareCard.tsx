'use client'

import { useEffect, useState } from 'react'

export default function ShareCard({ slug, name }: {
  slug: string
  name: string
}) {
  const url = `https://www.framevents.fr/card/${encodeURIComponent(slug)}`
  const [opened, setOpened] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!opened) return

    const controller = new AbortController()
    let objectUrl = ''

    fetch(`/card/${encodeURIComponent(slug)}/share-image`, {
      signal: controller.signal,
      cache: 'no-store'
    })
      .then(r => {
        if (!r.ok) throw new Error('Image indisponible')
        return r.blob()
      })
      .then(blob => {
        if (controller.signal.aborted) return
        if (blob.type !== 'image/png') throw new Error('Format invalide')
        const png = new File([blob], `${slug}.png`, { type: 'image/png' })
        objectUrl = URL.createObjectURL(png)
        setFile(png)
        setPreview(objectUrl)
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage('Image indisponible.')
      })

    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [opened, slug])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Lien copié.')
    } catch {
      setMessage(url)
    }
  }

  async function shareLink() {
    if (navigator.share) {
      try {
        await navigator.share({ title: name, url })
      } catch (e) {
        if (!(e instanceof Error && e.name === 'AbortError'))
          setMessage(url)
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(url)}`,
        '_blank', 'noopener,noreferrer')
    }
  }

  async function shareImage() {
    if (!file) return
    const data = { files: [file], text: url, title: name }
    if (navigator.share && navigator.canShare?.(data)) {
      try {
        await navigator.share(data)
      } catch (e) {
        if (!(e instanceof Error && e.name === 'AbortError'))
          setMessage('Téléchargez l’image et ajoutez le lien.')
      }
    } else {
      setMessage('Téléchargez l’image et ajoutez le lien dans WhatsApp.')
    }
  }

  const button = 'flex min-h-[48px] items-center justify-center rounded-full border border-current/30 px-5 py-3 text-sm font-semibold transition hover:opacity-70'

  return (
    <div className="mx-auto mt-5 max-w-[420px] space-y-3">
      <button type="button" onClick={shareLink}
        className={`${button} w-full`}>
        Partager ma carte
      </button>

      <button type="button" onClick={() => setOpened(true)}
        className={`${button} w-full`}>
        Partager en image
      </button>

      {opened && (
        <div className="space-y-3">
          {!file && !message && (
            <p className="text-center text-sm">Création de votre carte...</p>
          )}
          {preview && (
            <>
              <img src={preview} alt="Carte de visite"
                className="w-full rounded-2xl" />
              <button type="button" onClick={shareImage}
                className={`${button} w-full`}>
                Partager l’image
              </button>
              <a href={preview} download={`${slug}.png`}
                className={`${button} w-full`}>
                Télécharger l’image
              </a>
            </>
          )}
        </div>
      )}

      <button type="button" onClick={copyLink}
        className={`${button} w-full`}>
        Copier le lien
      </button>

      {message && (
        <p aria-live="polite" className="break-all text-center text-sm">
          {message}
        </p>
      )}
    </div>
  )
}
