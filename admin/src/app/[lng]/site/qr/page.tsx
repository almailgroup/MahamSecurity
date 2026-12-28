import { panelMetadata } from "@/components/panel/panel-metadata";
import { OwnQrScreen } from "@/components/people/site-screens";

export const generateMetadata = panelMetadata("siteQr");

/** The signed-in site's check-in QR code (inventory §5.3, POST /site/my-qr). */
export default function SiteQrPage() {
  return <OwnQrScreen />;
}
