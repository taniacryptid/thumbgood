import type { ContrastReport as Report } from '@/lib/template/render-2026'
import { PALETTE_NAMES, TEXT_DARK, TEXT_LIGHT } from '@/lib/template/brand'
import { LOGO_HEX } from '@/lib/template/logo'
import { cn } from '@/lib/utils'

const logoColorName = (hex: string) =>
  hex === LOGO_HEX.red
    ? PALETTE_NAMES.red
    : hex === LOGO_HEX.black
      ? 'black'
      : 'white'

const NAMES: Record<Report['items'][number]['key'], string> = {
  label: 'Label',
  headline: 'Headline',
  body: 'Body',
  details: 'Date and time',
  episode: 'Episode number',
  logo: 'Logo',
}

function Tag({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      title={ok ? 'Passes' : 'Fails'}
      className={cn(
        'rounded px-1.5 py-px font-mono text-[10px] leading-4',
        ok
          ? 'bg-success/15 text-success'
          : 'bg-destructive/15 text-destructive',
      )}
    >
      {label}
      <span className="sr-only">{ok ? ' passes' : ' fails'}</span>
    </span>
  )
}

/** The gradient generator's contrast check for the selected size. */
export function ContrastReport({
  report,
  sizeLabel,
}: {
  report: Report | null
  sizeLabel: string
}) {
  if (!report) {
    return (
      <p className="text-[11px] text-muted-foreground">
        Add text or a logo to check contrast.
      </p>
    )
  }
  const tone = report.textTone ?? report.logoTone ?? 'light'
  const aaFor = (x: Report['items'][number]) => (x.large ? 3 : 4.5)
  const fails = report.items.some((x) => x.ratio < aaFor(x))
  // Elements that pass in the still but dip below AA as the gradient moves.
  const loopDips = report.moves
    ? report.items.filter((x) => x.ratio >= aaFor(x) && x.loopRatio < aaFor(x))
    : []
  return (
    <div
      className="space-y-2 rounded-lg border border-border p-3"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 text-[13px]">
        <span
          aria-hidden="true"
          className="inline-block size-3 rounded-[3px] border border-border"
          style={{
            background: tone === 'light' ? TEXT_LIGHT : TEXT_DARK,
          }}
        />
        <span>
          <b className="font-medium">
            {tone === 'light' ? PALETTE_NAMES.white : PALETTE_NAMES.black}
          </b>{' '}
          {report.auto ? 'text, chosen automatically' : 'text, set by hand'}
        </span>
      </div>
      {report.headlineRed ? (
        <p className="text-[11px] text-muted-foreground">
          The headline is in the accent, {PALETTE_NAMES.red}.
        </p>
      ) : null}
      {report.logoColor ? (
        <p className="text-[11px] text-muted-foreground">
          The logo is {logoColorName(report.logoColor)}
          {report.logoAuto ? ', chosen automatically' : ', set by hand'}.
        </p>
      ) : null}
      <ul className="space-y-1">
        {report.items.map((x) => {
          const aa = x.large ? 3 : 4.5
          const aaa = x.large ? 4.5 : 7
          return (
            <li
              key={x.key}
              className="grid grid-cols-[minmax(0,1fr)_52px_auto] items-center gap-2 text-[12px]"
            >
              <span className="truncate text-muted-foreground">
                {NAMES[x.key]}
              </span>
              <span className="text-right font-mono">
                {Number.isFinite(x.ratio) ? x.ratio.toFixed(1) : '–'}:1
              </span>
              <span className="flex justify-end gap-1">
                {x.key === 'logo' ? (
                  <Tag label="3:1" ok={x.ratio >= 3} />
                ) : (
                  <>
                    <Tag label="AA" ok={x.ratio >= aa} />
                    <Tag label="AAA" ok={x.ratio >= aaa} />
                  </>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {fails ? (
        <p className="text-[11px] leading-snug text-warning">
          {report.noneOk && report.auto
            ? 'Neither light nor dark text reaches AA here. Raise Backing, move the text, or adjust the stops.'
            : 'Some text is below AA. Switch to Auto, raise Backing, or move the text.'}
        </p>
      ) : null}
      {loopDips.length ? (
        <p className="text-[11px] leading-snug text-muted-foreground">
          In the video loop,{' '}
          {loopDips
            .map(
              (x) =>
                `${NAMES[x.key].toLowerCase()} dips to ${x.loopRatio.toFixed(1)}:1`,
            )
            .join(', ')}{' '}
          as the gradient moves. Lower Motion or raise Backing if you’re
          exporting video.
        </p>
      ) : null}
      <p className="text-[11px] leading-snug text-muted-foreground">
        For {sizeLabel}, in the frame shown, which is what PNGs export. Ratios
        are the lowest contrast across 90% of each text area. The headline is
        checked as large text (3:1 for AA), the label, body and date as normal
        text (4.5:1), and the logo as a graphic (3:1). Photos over the text
        aren’t counted.
      </p>
    </div>
  )
}
