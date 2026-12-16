import DirectMessagePage from "./page-client";

export function generateStaticParams() {
  return [{ conversationId: "placeholder" }];
}

export const dynamicParams = true;

export default function Page() {
  return <DirectMessagePage />;
}
