"use client";

import VisitorList from "@/components/common/visitor/visitorList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function Visitorpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("visitor.visitor_list")}>
      <VisitorList t={t} lng={lng} />
    </ContentLayout>
  );
}
