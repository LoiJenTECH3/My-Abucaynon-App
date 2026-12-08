import type { z } from "zod";

import { errors } from "./errors";

/** Parse with a shared Zod schema; on failure throw VALIDATION with field → i18n key details. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message.startsWith("validation.") ? issue.message : "validation.invalid";
  }
  throw errors.validation({ fields });
}
