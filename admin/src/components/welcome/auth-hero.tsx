import Image from "next/image";
import { BellRing, CalendarCheck, Users } from "lucide-react";

import { getI18n } from "@/i18n/server";

/**
 * The brand side of the signed-out pages on wide screens: the Maham name, one line on what it is
 * and three short points. Decorative only: the form beside it carries every instruction, and phones
 * do not show it.
 */
export async function AuthHero() {
  const { t } = await getI18n();
  const points = [
    { icon: BellRing, text: t("welcome.hero.point1") },
    { icon: CalendarCheck, text: t("welcome.hero.point2") },
    { icon: Users, text: t("welcome.hero.point3") },
  ];
  return (
    <aside className="auth-hero relative hidden overflow-hidden text-on-hero lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div aria-hidden="true" className="auth-hero-glow" />
      <div className="relative flex items-center gap-4">
        <Image src="/maham-icon.png" alt="" width={56} height={56} className="rounded-control bg-on-hero/95 p-1" />
        <span className="text-heading font-bold">{t("welcome.brand")}</span>
      </div>
      <div className="relative flex max-w-[30rem] flex-col gap-8">
        <div className="flex flex-col gap-3">
          <p className="text-[2.25rem] leading-tight font-bold">{t("welcome.hero.heading")}</p>
          <p className="text-bar text-on-hero/85">{t("welcome.tagline")}</p>
        </div>
        <ul className="flex flex-col gap-4">
          {points.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-4">
              <span className="flex size-11 flex-none items-center justify-center rounded-control bg-on-hero/12 ring-1 ring-on-hero/20">
                <Icon aria-hidden="true" className="size-6" strokeWidth={2} />
              </span>
              <span className="text-body font-medium text-on-hero/95">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="relative text-caption text-on-hero/70">© {t("welcome.brand")}</p>
    </aside>
  );
}
