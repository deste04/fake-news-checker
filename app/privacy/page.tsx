import type { Metadata } from "next";
import { Banner } from "@astryxdesign/core/Banner";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

export const metadata: Metadata = {
  title: "Veritas privacy policy",
  description: "What Veritas does with the links and text you check",
};

// [BRACKETS] are placeholders the owner must fill in before going live.
const SECTIONS: [string, string][] = [
  [
    "Who is responsible",
    "The data controller is [OWNER NAME], [ADDRESS]. For any privacy question write to [CONTACT EMAIL].",
  ],
  [
    "What we process",
    "The link or text you submit, to score its writing style. Your IP address and basic request data (time, browser), which the hosting provider records in its server logs.",
  ],
  [
    "Why, and on what legal basis",
    "We use the link or text only to give you the result you asked for (GDPR art. 6.1.b). Server logs are kept for security and to keep the service running (legitimate interest, art. 6.1.f). The result is an automatic estimate with no legal or similarly significant effect on you (art. 22).",
  ],
  [
    "How long we keep it",
    "Veritas does not save the links or text you submit: they are processed in memory and discarded when the result is sent. Server logs are kept by the hosting provider for [LOG RETENTION PERIOD].",
  ],
  [
    "Who else sees it",
    "When you submit a link, our server downloads that page, so the site you linked sees a request from our server, not from you. The site runs on [HOSTING PROVIDER], which processes data on our behalf. [STATE WHETHER DATA LEAVES THE EU AND UNDER WHICH SAFEGUARDS.] No data is sold or shared for advertising.",
  ],
  [
    "Cookies and tracking",
    "Veritas sets no cookies, uses no analytics and loads no third party scripts or fonts.",
  ],
  [
    "Your rights",
    "You can ask to access, correct or delete your data, to restrict or object to its processing, and to receive it in a portable format (GDPR arts. 15 to 21). Write to [CONTACT EMAIL]. You can also complain to the Italian data protection authority, the Garante per la protezione dei dati personali (garanteprivacy.it), or to the authority where you live.",
  ],
];

export default function Privacy() {
  return (
    <Center axis="horizontal" padding={6}>
      <VStack gap={8} width="100%" maxWidth={720}>
        <VStack gap={2}>
          <Text as="h1" type="display-2">Privacy policy</Text>
          <Text color="secondary">Last updated 14 December 2026</Text>
        </VStack>

        {/* TODO: remove once the placeholders are filled in and the text is reviewed by a lawyer. */}
        <Banner
          status="warning"
          title="Draft"
          description="The parts in [BRACKETS] still need the owner's details. This text has not been reviewed by a lawyer yet."
        />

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
