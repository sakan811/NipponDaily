import { useState } from "#app";
import type { ReviewWay } from "../utils/learn";
import type { CardDeck } from "~~/shared/review";

/** What the reviews of each deck ask. Held in the tab's memory only, as the
 *  card style is: a reload starts at “Mixed”. */
export const useReviewWays = () =>
  useState<Record<CardDeck, ReviewWay>>("review-ways", () => ({
    word: "mixed",
    kanji: "mixed",
    kana: "mixed",
  }));
