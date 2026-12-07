import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { SavedTemplate } from '@/lib/account/api'
import { DESIGN_KINDS } from '@/lib/template/state'

const kindLabel = (k: string) =>
  DESIGN_KINDS.find((d) => d.value === k)?.label ?? 'Design'

const when = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/** Saved templates, newest first: open one to start from it. */
export function TemplateLibrary({
  templates,
  openId,
  loading,
  onOpen,
  onDelete,
}: {
  templates: SavedTemplate[]
  /** The template open in the editor, if any. */
  openId: string | null
  loading: boolean
  onOpen: (t: SavedTemplate) => void
  onDelete: (t: SavedTemplate) => void
}) {
  if (loading && templates.length === 0)
    return (
      <p className="text-[12px] text-muted-foreground">Loading templates…</p>
    )
  if (templates.length === 0)
    return (
      <p className="rounded-lg border border-dashed border-border p-3 text-[12px] leading-snug text-muted-foreground">
        No templates yet. When a design is ready, save it as a template in
        Export, and start the next one from it.
      </p>
    )
  return (
    <ul className="grid grid-cols-2 gap-2">
      {templates.map((t) => (
        <li key={t.id} className="group relative">
          <button
            type="button"
            aria-pressed={t.id === openId}
            onClick={() => onOpen(t)}
            className="block w-full overflow-hidden rounded-lg border border-border text-left transition-colors hover:border-foreground aria-pressed:border-primary motion-reduce:transition-none"
          >
            <span className="block aspect-square bg-muted">
              {t.preview ? (
                <img
                  src={t.preview}
                  alt=""
                  className="size-full object-cover"
                />
              ) : null}
            </span>
            <span className="block px-2 py-1.5">
              <span className="block truncate text-[12px] font-medium">
                {t.name}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {kindLabel(t.kind)} · {when(t.updatedAt)}
              </span>
            </span>
          </button>
          <Button
            variant="secondary"
            size="icon-xs"
            className="absolute top-1.5 right-1.5 rounded-full opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
            aria-label={`Delete ${t.name}`}
            onClick={() => onDelete(t)}
          >
            <Trash2 />
          </Button>
        </li>
      ))}
    </ul>
  )
}
