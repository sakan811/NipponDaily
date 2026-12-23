import { useState } from "#app";
import type { CardStyle } from "../utils/learn";

/** How the flashcards ask, for every deck alike. Held in the tab's memory only,
 *  as a deck's place is: a reload starts at the first style. */
export const useCardStyle = () =>
  useState<CardStyle>("card-style", () => "choose");
