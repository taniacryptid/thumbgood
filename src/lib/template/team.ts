/**
 * People: saved headshots from the active brand kit, offered in every speaker
 * card so regular hosts don't upload (or cut out) their photo every time.
 * Signed-in users add people from a speaker card (Save to brand) and the kit
 * stores the cut-out and where the head sits.
 */

import type { BrandPerson } from '@/lib/brand/kit'
import { getBrand } from './brand'
import type { PhotoAsset } from './state'
import { createPhotoAsset, imageUrlToCanvas } from './photo'

export type TeamMember = BrandPerson

/** The active kit's people. */
export const teamMembers = (): readonly TeamMember[] => getBrand().people

export function findTeamMember(id: unknown) {
  return teamMembers().find((m) => m.id === id)
}

export function findTeamMemberByName(name: unknown) {
  if (typeof name !== 'string') return undefined
  const n = name.trim().toLowerCase()
  return n ? teamMembers().find((m) => m.name.toLowerCase() === n) : undefined
}

const cache = new Map<string, Promise<HTMLCanvasElement>>()

/** Loads a person's photo once per tab and prepares it like an upload. */
export async function loadTeamPhoto(member: TeamMember): Promise<PhotoAsset> {
  let canvas = cache.get(member.photo)
  if (!canvas) {
    canvas = imageUrlToCanvas(
      member.photo,
      `The photo for ${member.name || 'this person'} could not be loaded.`,
    )
    cache.set(member.photo, canvas)
    canvas.catch(() => cache.delete(member.photo))
  }
  return createPhotoAsset(await canvas, member.id, member.framing)
}
