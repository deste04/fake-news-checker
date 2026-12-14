import type { Metadata } from "next";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Center axis="horizontal" padding={6} style={{ minHeight: "calc(100dvh - 160px)", alignItems: "center" }}>
      <VStack gap={8} width="100%" maxWidth={1040}>
        <Text as="p" type="display-1" color="secondary" style={{ fontSize: "clamp(96px, 18vw, 200px)", lineHeight: 1, opacity: 0.5 }}>
          404
        </Text>
        <VStack gap={2}>
          <Text as="h1" type="display-2">Page not found</Text>
          <Text color="secondary" textWrap="pretty">There is nothing at this address. The link may be mistyped or out of date.</Text>
        </VStack>
        <div>
          <Button label="Back to the home page" variant="primary" href="/" />
        </div>
      </VStack>
    </Center>
  );
}
