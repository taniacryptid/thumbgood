/**
 * In-browser background removal with MODNet (Apache-2.0), a portrait matting
 * model, run through Transformers.js. Photos never leave the device.
 *
 * The library loads from a CDN on first use so it adds nothing to the page's
 * initial bundle. The model (about 25 MB) is cached by the browser afterward.
 */

const TRANSFORMERS_URL =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js'
const MODEL_ID = 'Xenova/modnet'

export interface RemovalProgress {
  stage: 'download' | 'process'
  /** 0 to 1 while downloading, when the size is known. */
  progress?: number
}

interface RawImageLike {
  toCanvas(): OffscreenCanvas | HTMLCanvasElement
}
type Segmenter = (input: string) => Promise<RawImageLike[]>

interface TransformersModule {
  env: { allowLocalModels: boolean }
  pipeline: (
    task: string,
    model: string,
    options: Record<string, unknown>,
  ) => Promise<Segmenter>
}

let segmenterPromise: Promise<Segmenter> | null = null
const listeners = new Set<(p: RemovalProgress) => void>()
const downloads = new Map<string, { loaded: number; total: number }>()

function emit(p: RemovalProgress) {
  listeners.forEach((l) => l(p))
}

function onModelProgress(e: {
  status?: string
  file?: string
  loaded?: number
  total?: number
}) {
  if (e.status !== 'progress' || !e.file || !e.total) return
  downloads.set(e.file, { loaded: e.loaded ?? 0, total: e.total })
  let loaded = 0
  let total = 0
  downloads.forEach((d) => {
    loaded += d.loaded
    total += d.total
  })
  emit({ stage: 'download', progress: total ? loaded / total : undefined })
}

async function hasWebGpuAdapter() {
  try {
    const gpu = (
      navigator as Navigator & {
        gpu?: { requestAdapter: () => Promise<unknown> }
      }
    ).gpu
    return Boolean(gpu && (await gpu.requestAdapter()))
  } catch {
    return false
  }
}

function getSegmenter(): Promise<Segmenter> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      emit({ stage: 'download' })
      const tf = (await import(
        /* @vite-ignore */ TRANSFORMERS_URL
      )) as TransformersModule
      tf.env.allowLocalModels = false
      const base = { dtype: 'fp32', progress_callback: onModelProgress }
      // Only try WebGPU when the browser can actually hand out a GPU. A failed
      // WebGPU attempt can leave the runtime unable to fall back to WebAssembly.
      if (await hasWebGpuAdapter()) {
        try {
          return await tf.pipeline('background-removal', MODEL_ID, {
            ...base,
            device: 'webgpu',
          })
        } catch {
          // Fall back to WebAssembly below.
        }
      }
      return await tf.pipeline('background-removal', MODEL_ID, {
        ...base,
        device: 'wasm',
      })
    })().catch((err) => {
      segmenterPromise = null
      throw err
    })
  }
  return segmenterPromise
}

export async function removeBackground(
  source: HTMLCanvasElement,
  onProgress?: (p: RemovalProgress) => void,
): Promise<HTMLCanvasElement> {
  if (onProgress) listeners.add(onProgress)
  try {
    const segmenter = await getSegmenter()
    onProgress?.({ stage: 'process' })
    const blob = await new Promise<Blob>((resolve, reject) =>
      source.toBlob(
        (b) =>
          b ? resolve(b) : reject(new Error('Could not read the photo.')),
        'image/png',
      ),
    )
    const url = URL.createObjectURL(blob)
    try {
      const [result] = await segmenter(url)
      const matte = result.toCanvas()
      const out = document.createElement('canvas')
      out.width = matte.width
      out.height = matte.height
      out.getContext('2d')!.drawImage(matte, 0, 0)
      return out
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(
      `Background removal didn’t work in this browser (${message}). Use Touch up to erase the background by hand, or upload a PNG with a transparent background.`,
      { cause: err },
    )
  } finally {
    if (onProgress) listeners.delete(onProgress)
  }
}
