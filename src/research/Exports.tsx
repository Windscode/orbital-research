import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function saveCsv(basename: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = basename + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** The feedback belongs to this exact selection, including the cursor.
 * If the clipboard is unavailable the URL stays selectable. */
export function CopySelection({
  hash,
  label = '复制当前链接',
}: {
  hash: string
  label?: string
}) {
  const url = new URL(hash, location.href).href
  const [status, setStatus] = useState<{ url: string; ok: boolean }>()
  const shown = status?.url === url ? status : null
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            setStatus({ url, ok: true })
          } catch {
            setStatus({ url, ok: false })
          }
        }}
      >
        {shown?.ok ? <Check size={15} /> : <Copy size={15} />}
        <span aria-live="polite">{shown?.ok ? '链接已复制' : label}</span>
      </button>
      {shown?.ok === false && (
        <input
          aria-label="请手动复制此链接"
          type="text"
          value={url}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  )
}
