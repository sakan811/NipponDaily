import { ok } from "../../utils/api-response";
import { requireOwner } from "../../utils/review-access";
import { readPractice } from "../../utils/review-store";
import { todayJst } from "~~/shared/words";
import type { PracticeToday } from "~~/types/index";

/** Whether the free cards may save here, asked before any answer is sent: only
 *  an answer means signed in, with how many were given today. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const date = todayJst();
  const { days } = await readPractice(config, date, 1);
  const payload: PracticeToday = { date, answers: days[0]?.answers ?? 0 };
  return ok(payload);
});
