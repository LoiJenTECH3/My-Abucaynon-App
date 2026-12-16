import type { Href } from "expo-router";

/**
 * Short paths the API may use for a record → where that screen lives in the app.
 * (Services screens sit inside the Services tab, under /services/.)
 */
const REWRITES: [RegExp, string][] = [
  [/^\/reports(\/|$)/, "/services/reports$1"],
  [/^\/announcements(\/|$)/, "/services/announcements$1"],
  [/^\/activities(\/|$)/, "/services/activities$1"],
  [/^\/requests(\/|$)/, "/services/requests$1"],
  [/^\/bookings(\/|$)/, "/services/bookings$1"],
  [/^\/lost-found(\/|$)/, "/services/lost-found$1"],
];

/**
 * Turns a link from the API (a notification's `url`) into an in-app route, or
 * null when it isn't one we should open: only app paths ("/…"), never web
 * addresses or "//host" links. Unknown paths land on the app's Not Found screen.
 */
export function toAppHref(url: string | null | undefined): Href | null {
  if (!url) return null;
  let path = url.trim();
  // Accept our own scheme too: myabucaynonapp://services/reports/123
  path = path.replace(/^myabucaynonapp:\/\//, "/");
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  for (const [pattern, target] of REWRITES) {
    if (pattern.test(path)) {
      path = path.replace(pattern, target);
      break;
    }
  }
  return path as Href;
}
