"use client";

import AssetCategoryList from "@/components/common/assets/AssetCategoryList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function AssetCategoryPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("asset_category.category_list")}>
      <AssetCategoryList t={t} lng={lng} />
    </ContentLayout>
  );
}
