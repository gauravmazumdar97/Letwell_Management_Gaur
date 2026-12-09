import { HttpError } from "./errors.js";

export function routeParam(value: string | string[] | undefined, name = "id"): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) {
    throw new HttpError(400, `Missing route parameter: ${name}`);
  }
  return raw;
}
