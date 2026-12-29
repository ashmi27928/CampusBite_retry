import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

interface QRCodeProps {
  value: string
  size?: number
}

export function QRCodeComponent({ value, size = 200 }: QRCodeProps) {
  const [svg, setSvg] = useState<string | null>(null)

  useEffect(() => {
    QRCode.toString(value, { type: 'svg', width: size, margin: 2 }, (err, str) => {
      if (err) return
      setSvg(str)
    })
  }, [value, size])

  if (!svg) return <p style={{ height: size }} className="text-sm text-ink-muted">Loading QR code…</p>

  return <div role="img" aria-label="Pickup QR code" dangerouslySetInnerHTML={{ __html: svg }} />
}
