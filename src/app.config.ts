/**
 * The product itself, as opposed to any one brand (brand kits hold those).
 * The name is always written in lowercase.
 */
export const APP = {
  name: 'thumbgood',
  tagline: 'Make it thumb good.',
  /** The caption by the Export step's downloads. */
  exportCaption: 'Dumb good thumbnails in 7 sizes.',
  description:
    'Make on-brand graphics for livestreams, workshops, podcasts and videos. Set up your brand once, then make every size at once.',
  /**
   * Prefix for the browser's saved settings. Changing it starts everyone
   * fresh, so leave it unless that's the goal.
   */
  storagePrefix: 'taniacryptid-studio',
} as const
