import { pageMetadata, PlaceholderPage } from "@/components/shell/placeholder-page";

export const generateMetadata = pageMetadata("news");

export default function NewsPage() {
  return <PlaceholderPage id="news" />;
}
