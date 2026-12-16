import MessageThreadPage from "./page-client";

export function generateStaticParams() {
  return [{ requestId: "placeholder" }];
}

export const dynamicParams = true;

export default function Page() {
  return <MessageThreadPage />;
}
