import type { Metadata } from "next";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "Veritas saves nothing about the links you check: no accounts, no history, no tracking.",
  alternates: { canonical: "/privacy" },
};

const EMAIL = <Link href="mailto:destefano.alessandro2004@gmail.com">destefano.alessandro2004@gmail.com</Link>;

const SECTIONS: [string, React.ReactNode][] = [
  [
    "In short",
    "Veritas saves nothing. There is no database, no account and no cookie. The link you check is used to compute the result and then discarded. The only trace is the technical log kept by our hosting provider, which deletes it on its own after a short time.",
  ],
  [
    "Who is responsible",
    <>The data controller is Alessandro. For any privacy question write to {EMAIL}.</>,
  ],
  [
    "What happens to the link you check",
    "Our server downloads the page, so that site sees a request from our server, not from you. The text is scored in memory. To look up published fact checks, only the article's headline is sent to Google LLC through the Google Fact Check Tools API, without your IP address. Nothing is written to disk and nothing is kept once the result is sent (GDPR art. 6.1.b). The result is an automatic estimate with no legal or similarly significant effect on you (art. 22).",
  ],
  [
    "Hosting logs",
    "The site runs on Vercel Inc. Like any web host, Vercel records each request (IP address, time, browser, address requested) to keep the service secure and running (legitimate interest, art. 6.1.f). These logs are held by Vercel, may be processed in the United States under the EU-US Data Privacy Framework and standard contractual clauses, and are deleted automatically under Vercel's retention policy.",
  ],
  [
    "Cookies and tracking",
    "No cookies, no analytics, no advertising, no third party scripts or fonts. No data is sold or shared.",
  ],
  [
    "Your rights",
    <>You can ask to access, correct or delete your data, to restrict or object to its processing, and to receive it in a portable format (GDPR arts. 15 to 21). Since Veritas keeps nothing, there is usually nothing to hand over. Write to {EMAIL}.</>,
  ],
];

export default function Privacy() {
  return (
    <Center axis="horizontal" padding={6}>
      <VStack gap={8} width="100%" maxWidth={1040}>
        <VStack gap={2}>
          <Text as="h1" type="display-2">Privacy policy</Text>
          <Text color="secondary">Last updated 14 December 2026</Text>
        </VStack>


        {SECTIONS.map(([title, body]) => (
          <VStack key={title} gap={2}>
            <Heading level={2}>{title}</Heading>
            <Text textWrap="pretty">{body}</Text>
          </VStack>
        ))}
      </VStack>
    </Center>
  );
}
