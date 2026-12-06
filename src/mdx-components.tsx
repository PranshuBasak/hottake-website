import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { learnComponents } from "@/components/learn/mdx";
import { ghUrl } from "@/lib/learn/course";

/**
 * Global MDX components with client-side navigation for internal links. `gh:<path>` links (used by the course
 * in src/content/learn) point at a file in the app's GitHub repo.
 */
const components: MDXComponents = {
  ...learnComponents,
  a: ({ href = "", children, ...rest }) =>
    href.startsWith("gh:") ? (
      <a href={ghUrl(href)} target="_blank" rel="noopener noreferrer" {...rest}>
        {children}
      </a>
    ) : href.startsWith("/") || href.startsWith("#") ? (
      <Link href={href} {...rest}>
        {children}
      </Link>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
        {children}
      </a>
    ),
};

export function useMDXComponents(): MDXComponents {
  return components;
}
