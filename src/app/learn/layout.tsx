import type { Metadata } from "next";

// The course is open to anyone with the link but kept out of search, the sitemap and the site menus.
export const metadata: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function LearnLayout({ children }: LayoutProps<"/learn">) {
  return <div className="container-site pt-28 pb-24">{children}</div>;
}
