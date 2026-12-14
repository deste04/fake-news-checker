import type { Metadata } from "next";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ScanSearch } from "lucide-react";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Center axis="horizontal" padding={6}>
      <VStack gap={6} width="100%" maxWidth={1040}>
        <VStack gap={2}>
          <Text color="secondary">404</Text>
          <Text as="h1" type="display-2" textWrap="balance">This page doesn&apos;t exist.</Text>
          <Text color="secondary" textWrap="pretty">
            Unlike the articles you check here, this one is definitely not real. The link may be wrong or the page may have moved.
          </Text>
        </VStack>
        <div>
          <Button label="Check an article" variant="primary" icon={<ScanSearch size={18} />} href="/" />
        </div>
      </VStack>
    </Center>
  );
}
