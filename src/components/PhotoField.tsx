import { useState } from 'react'
import { photoUrl, shrinkPhoto } from '@/lib/photos'
import { errorText } from '@/lib/utils'

/**
 * Choose, see and remove one photo. `value` is a saved path, a new photo as a data: address, or null.
 * The parent uploads it when the form is saved.
 */
export function PhotoField({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  const [error, setError] = useState('')
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {value && <img src={value.startsWith('data:') ? value : photoUrl(value)} alt="" className="h-20 w-24 rounded-xl object-cover" />}
        <label className="btn-outline cursor-pointer whitespace-nowrap has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink">
          {value ? 'Change photo' : 'Add a photo'}<span className="sr-only"> for {label}</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const [file] = e.target.files ?? []
              e.target.value = '' // so the same file can be chosen again
              if (!file) return
              setError('')
              shrinkPhoto(file).then(onChange, (failure) => setError(errorText(failure)))
            }}
          />
        </label>
        {value && <button type="button" className="min-h-11 px-1 text-ink-soft underline underline-offset-4" onClick={() => onChange(null)}>Remove<span className="sr-only"> photo for {label}</span></button>}
      </div>
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
    </div>
  )
}
