/**
 * The numbers the background music turns on, written once so the player, the
 * Seasons chapter and the test that measures the tracks read the same value.
 * Data-free and import-free.
 */

/** The background music volume slider's range, in percent. */
export const BGM_VOLUME_MIN = 0;
export const BGM_VOLUME_MAX = 100;

/** The integrated loudness every track is mastered to (`public/audio/*.mp3`). */
export const BGM_LOUDNESS_LUFS = -16;

/** One track fading out as the next fades in, when the season changes. */
export const BGM_CROSSFADE_MS = 2000;

/** The attribute on `<html>` that reads "on" while the music plays, so the
 *  seasonal scene (`tailwind.css`) can answer it. Set by `useBgm`. */
export const BGM_ROOT_ATTRIBUTE = "data-music";

/** Set beside `BGM_ROOT_ATTRIBUTE` while the scene is following the track's
 *  loudness (`BGM_LEVEL_PROPERTY`); without it the scene falls back to a slow
 *  steady swell. Set by `useBgm`. */
export const BGM_LIVE_ATTRIBUTE = "data-music-live";

/** The custom property on `<html>` that carries how loud the track is right
 *  now, smoothed and scaled to 0..1, so the scene can breathe with the music.
 *  Set by `useBgm`, read by the stylesheet. */
export const BGM_LEVEL_PROPERTY = "--music-level";

/** How many times a second the level is read: smooth enough for a glow and
 *  light enough to cost nothing. */
export const BGM_LEVEL_HZ = 10;
