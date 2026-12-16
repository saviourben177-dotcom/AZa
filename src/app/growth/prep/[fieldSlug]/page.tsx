import PrepFieldPage from "./page-client";

export function generateStaticParams() {
  return [{ fieldSlug: "placeholder" }];
}

export const dynamicParams = true;

export default function Page() {
  return <PrepFieldPage />;
}
