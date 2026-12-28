import "server-only";

import type { ActionResult } from "@/lib/action-result";
import { toTask, toTaskDay, WORKFORCE, type Task, type TaskDay } from "@/lib/ops/tasks";
import { searchPattern } from "@/lib/team/list-params";
import { arr, obj, str } from "@/lib/time/read";

import { pageApi } from "../api/client";
import { companyClock, imageBase } from "../time/load";
import { opsApi, type OpsSession } from "./access";

type Query = Record<string, string | number | undefined>;
type Read = (path: string, query: Query) => Promise<ActionResult<unknown>>;

/** For Server Components (pageApi) or Server Actions (actionApi through opsApi). */
export const readForPage: Read = (path, query) => pageApi<unknown>(path, { query });
export const readForAction =
  (access: Pick<OpsSession, "session">): Read =>
  (path, query) =>
    opsApi(access, path, { query });

/**
 * One task and its first day. There is no "one task" endpoint: GET get-task-details names the
 * task's title and assignee, then get-task (searched by them) gives the full row.
 */
export async function findTask(read: Read, id: string, zone: string): Promise<{ task: Task | null; first: TaskDay | null; failed: boolean }> {
  const days = await read("/task/get-task-details", { taskId: id, page: 1, limit: 1 });
  if (!days.ok) return { task: null, first: null, failed: days.error.kind !== "message" };
  const first = arr(days.data)[0];
  if (!first) return { task: null, first: null, failed: false };
  const day = toTaskDay(first, imageBase(), zone);
  const list = await read("/task/get-task", {
    page: 1,
    limit: 50,
    userType: WORKFORCE[day.task.workforce],
    search: day.task.title ? searchPattern(day.task.title) : undefined,
    guardId: day.task.assigneeId || undefined,
  });
  const row = list.ok ? arr(list.data).find((entry) => str(obj(entry)._id) === id) : undefined;
  return { task: row ? toTask(row, imageBase(), zone) : null, first: day, failed: !list.ok };
}

export const findTaskFor = (access: Pick<OpsSession, "session">, id: string) => findTask(readForAction(access), id, companyClock(access.session).zone);
