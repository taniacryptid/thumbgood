import * as React from 'react'
import { LoaderCircle, Save } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/**
 * Saving the design as a template: a new one, or changes to the template
 * that's open. Templates keep everything but the photos.
 */
export function SaveTemplate({
  signedIn,
  open,
  suggestedName,
  brandName,
  saving,
  onSave,
  onSignIn,
}: {
  signedIn: boolean
  /** The template being edited, if one was opened. */
  open: { id: string; name: string } | null
  suggestedName: string
  /** The saved brand kit it will open with, or null for the starter. */
  brandName: string | null
  saving: boolean
  onSave: (name: string, asNew: boolean) => void
  onSignIn: () => void
}) {
  // The parent remounts this per template (key), so the name starts fresh.
  const [name, setName] = React.useState(open?.name ?? '')

  if (!signedIn)
    return (
      <div className="space-y-2">
        <p className="text-[12px] leading-snug text-muted-foreground">
          Templates keep this design’s text, layout and style (not the photos)
          so the next episode or event starts here.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={onSignIn}
        >
          Sign in to save templates
        </Button>
      </div>
    )

  const finalName = name.trim() || suggestedName
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(finalName, !open)
      }}
    >
      <Input
        aria-label="Template name"
        placeholder={suggestedName}
        value={name}
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="flex flex-wrap gap-1.5">
        <Button
          type="submit"
          size="sm"
          className="rounded-full"
          disabled={saving}
        >
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          {open ? 'Save changes' : 'Save template'}
        </Button>
        {open ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            disabled={saving}
            onClick={() => onSave(finalName, true)}
          >
            Save as new
          </Button>
        ) : null}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">
        {brandName
          ? `Opens with the ${brandName} brand kit. Photos aren’t saved, except people from the kit.`
          : 'Opens with the starter brand. Save a brand kit first to keep yours with it. Photos aren’t saved.'}
      </p>
    </form>
  )
}
