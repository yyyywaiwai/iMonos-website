import { ChevronDown } from "lucide-react";
import { Accordion } from "radix-ui";

export interface FaqItem {
  tag: string;
  question: string;
  /** Trusted authored markup. */
  answer: string;
}

/* The whole tree has to live in one component: Astro renders each child in a
   `.astro` file as its own root, so Radix's context would not reach the items. */
export function FaqAccordion({ items }: { items: FaqItem[] }) {
  return (
    <Accordion.Root type="single" collapsible className="mt-8 border-t border-border divide-y divide-border">
      {items.map(({ tag, question, answer }, i) => (
        <Accordion.Item key={i} value={`item-${i}`}>
          <Accordion.Header asChild>
            <h2>
              <Accordion.Trigger className="group flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span className="min-w-0">
                  <span className="mb-1 block text-sm text-muted-foreground">{tag}</span>
                  <span className="leading-7 font-medium text-pretty">{question}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-180"
                  strokeWidth={1.5}
                />
              </Accordion.Trigger>
            </h2>
          </Accordion.Header>
          <Accordion.Content>
            <div
              className="pb-6 text-sm leading-7 wrap-anywhere text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-primary [&_li]:my-1 [&_p]:mt-3 [&_p:first-child]:mt-0 [&_strong]:font-medium [&_strong]:text-foreground [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: answer }}
            />
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
