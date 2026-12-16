import BusinessDetailPage from "./page-client";

// Static export requires generateStaticParams for dynamic routes. There is
// no fixed list of business ids known at build time, so we export none and
// rely on dynamicParams (client-side rendering handles the actual id via
// useParams() once the static shell loads in the WebView).
// output: "export" requires at least one static param per dynamic route.
// The real id is resolved client-side via useParams() once the WebView
// loads this static shell, so the placeholder path is never actually
// shown to users — any other id just reuses this same prerendered shell.
export function generateStaticParams() {
  return [{ id: "placeholder" }];
}

export const dynamicParams = true;

export default function Page() {
  return <BusinessDetailPage />;
}
