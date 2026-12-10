import { useEffect, useState } from 'react'
import { Camera, ExternalLink } from 'lucide-react'
import { apiJson } from '../lib/api'

type Photo = {
  title?: string
  image_url?: string | null
  thumb_url?: string | null
  source_url?: string
  description?: string
  is_general?: boolean
}

type PhotosResponse = {
  provider?: string
  attribution?: string
  attribution_url?: string
  provider_error?: string
  results?: Photo[]
}

export default function DestinationPhotos({ name, region = '' }: { name: string; region?: string }) {
  const [data, setData] = useState<PhotosResponse | null>(null)
  const [error, setError] = useState('')
  const [loadedKey, setLoadedKey] = useState('')
  const requestKey = `${name}|${region}`
  const loading = loadedKey !== requestKey
  const [failedForKey, setFailedForKey] = useState('')
  const [failed, setFailed] = useState<Record<number, boolean>>({})
  const imageFailed = failedForKey === requestKey ? failed : {}

  useEffect(() => {
    const controller = new AbortController()
    const regionQs = region ? `&region=${encodeURIComponent(region)}` : ''
    apiJson<PhotosResponse>(`/api/photos/destination?name=${encodeURIComponent(name)}${regionQs}`, { signal: controller.signal }, 12000)
      .then(payload => {
        if (controller.signal.aborted) return
        setData(payload)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Destination photos are unavailable right now. The map and places still work.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(requestKey)
      })
    return () => controller.abort()
  }, [name, region, requestKey])

  const photos = (data?.results ?? []).filter((photo, index) => (photo.image_url || photo.thumb_url) && !imageFailed[index])

  return (
    <section className="destination-photos" aria-label={`Photos of ${name}`}>
      <div className="destination-photos-head">
        <span className="eyebrow"><Camera size={13} /> DESTINATION PHOTOS</span>
        <h3>{name} in pictures</h3>
        <p>General destination images from Wikimedia Commons. They are not venue photos unless the caption says so.</p>
      </div>
      {loading && <p role="status">Loading destination photos…</p>}
      {error && <p role="status">{error}</p>}
      {!loading && !error && photos.length > 0 && (
        <div className="destination-photo-grid">
          {photos.slice(0, 3).map((photo, index) => (
            <figure key={`${photo.source_url ?? index}-${index}`} className="destination-photo-card">
              <img
                src={photo.thumb_url || photo.image_url || ''}
                alt={photo.title ? `${name} — ${photo.title}` : `General photo of ${name} from Wikimedia Commons`}
                loading="lazy"
                onError={() => {
                  setFailedForKey(requestKey)
                  setFailed(current => ({ ...(failedForKey === requestKey ? current : {}), [index]: true }))
                }}
              />
              <figcaption>
                <span>{photo.title || `General ${name} image`}</span>
                <small>
                  {photo.description || 'General destination image. It may not show a specific venue.'}
                </small>
                {photo.source_url && (
                  <a href={photo.source_url} target="_blank" rel="noreferrer">
                    Source: Wikimedia Commons <ExternalLink size={11} />
                  </a>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {!loading && !error && photos.length === 0 && (
        <div className="place-photo-fallback" role="img" aria-label={`No destination photo available for ${name}`}>
          <Camera size={20} />
          <p>No suitable destination photo was found. TripMate shows a neutral fallback instead of an unrelated image.</p>
        </div>
      )}
      {data?.attribution && (
        <p className="photo-attribution">
          {data.attribution_url ? (
            <a href={data.attribution_url} target="_blank" rel="noreferrer">{data.attribution} <ExternalLink size={11} /></a>
          ) : (
            data.attribution
          )}
          {' · '}{data.provider || 'Wikimedia Commons'}
        </p>
      )}
      {data?.provider_error && <p className="photo-attribution">{data.provider_error}. Showing the neutral fallback.</p>}
    </section>
  )
}
