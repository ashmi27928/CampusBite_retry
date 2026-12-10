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

  if (!svg) {
    return (
      <div className="w-full h-full flex items-center justify-center animate-pulse bg-brown-50/50 rounded-lg">
        <span className="text-brown-400 text-xs">Generating QR...</span>
      </div>
    )
  }

  return (
    <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: svg }} />
  )
}
