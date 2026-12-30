import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

/** Fills the width of its box. Keep the box white, or phone cameras may not read it. */
export function QRCodeComponent({ value }: { value: string }) {
  const [svg, setSvg] = useState<string | null>(null)

  useEffect(() => {
    QRCode.toString(value, { type: 'svg', margin: 2 }, (err, str) => {
      if (!err) setSvg(str)
    })
  }, [value])

  if (!svg) return <p className="grid aspect-square place-items-center text-sm text-ink-soft">Loading QR code…</p>

  return <div role="img" aria-label="Pickup QR code" className="aspect-square [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
}
