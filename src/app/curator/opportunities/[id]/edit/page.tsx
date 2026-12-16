import EditOpportunityPage from "./page-client";

export function generateStaticParams() {
  return [{ id: "placeholder" }];
}

export const dynamicParams = true;

export default function Page() {
  return <EditOpportunityPage />;
}
