// Record-detail routing helpers for the fully static (no hosting) build.
//
// Why this exists: `output: "export"` can only pre-render a fixed, known set
// of HTML files at build time. A Next.js dynamic filesystem route like
// `/opportunities/[id]/page.tsx` can only ever produce one physical file
// (`/opportunities/placeholder/index.html`), so a cold load of an arbitrary
// id — a deep link, a push-notification tap, or the WebView restoring after
// the app was killed — has no matching file to load and fails even though
// Capacitor's local server is working correctly.
//
// In-app navigation (tapping a <Link> while the app's JS is already running)
// still worked under the old [id] scheme, because Next's client-side router
// never needs to fetch a new file for that case — it just updates React
// state. So this bug was invisible during normal use and only showed up on
// cold starts into a specific record.
//
// The fix: every record-detail route lives at a STATIC path (e.g.
// `/opportunities/view/`) and the record's id travels as a query string
// param (`?id=...`) rather than a path segment. A query string needs no
// extra file at build time — `/opportunities/view/index.html` is the same
// single file regardless of which id is requested, and the id is read
// client-side exactly the way it already was (just from the query string
// instead of the path). This keeps every existing page-client.tsx's data
// -fetching logic unchanged; only the URL shape and the one line that reads
// the id move.
//
// To add a new record-detail route: add its path below, use recordHref(...)
// to build links to it, and useRecordParam(...) in its page-client.tsx in
// place of the old useParams() read.

export const RECORD_ROUTES = {
  opportunity: "/opportunities/view/",
  business: "/businesses/directory/view/",
  marketplaceListing: "/businesses/marketplace/view/",
  team: "/businesses/team-finder/view/",
  teamJoin: "/businesses/team-finder/view/join/",
  teamMessage: "/businesses/team-finder/messages/view/",
  curatorOpportunityEdit: "/curator/opportunities/view/edit/",
  course: "/growth/courses/view/",
  idea: "/growth/ideas/view/",
  prepField: "/growth/prep/view/",
  conversation: "/messages/view/",
  profile: "/u/view/",
} as const;

export type RecordRouteKey = keyof typeof RECORD_ROUTES;

/**
 * Build an href for a record-detail page: recordHref("opportunity", id) ->
 * "/opportunities/view/?id=<id>". Pass extra query params (e.g. a parent id
 * for a nested route) as the third argument.
 */
export function recordHref(
  route: RecordRouteKey,
  id: string,
  extraParams?: Record<string, string>
): string {
  const params = new URLSearchParams({ id, ...extraParams });
  return `${RECORD_ROUTES[route]}?${params.toString()}`;
}
