import type { ExploreFilters } from "~~/types/index";
import {
  FREQUENCY_GROUPS,
  POS_GROUPS,
  STRATUM_UNSTATED,
  WORD_PROCESSES,
  WORD_STRATA,
} from "~~/shared/word-labels";
import { PITCH_TYPES, PITCH_UNSTATED } from "./pitch";

/**
 * The filters besides the level, in the words the filters themselves use
 * ("Verb, flat (heiban), “water”"), in one line for the Learn page.
 */
export function filterSummary(filters: ExploreFilters): string {
  const join = filters.match === "all" ? " and " : " or ";
  const list = (labels?: string[]) =>
    labels?.length ? [labels.join(join)] : [];
  return [
    ...(filters.q ? [`“${filters.q}”`] : []),
    ...list(
      filters.stratum?.map((k) =>
        k === "unstated" ? STRATUM_UNSTATED.label : WORD_STRATA[k].label,
      ),
    ),
    ...list(filters.process?.map((k) => WORD_PROCESSES[k].label)),
    ...list(filters.pos?.map((k) => POS_GROUPS[k].label)),
    ...list(filters.frequency?.map((k) => FREQUENCY_GROUPS[k].label)),
    ...list(
      filters.pitch?.map((k) =>
        k === "unstated" ? PITCH_UNSTATED.label : PITCH_TYPES[k].label,
      ),
    ),
    ...(filters.part ? [`written with the part ${filters.part}`] : []),
  ].join(", ");
}
