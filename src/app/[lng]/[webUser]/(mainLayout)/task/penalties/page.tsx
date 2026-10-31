"use client";

import TaskPenaltyList from "@/components/common/penalty/TaskPenaltyList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function TaskPenaltiesPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("penalty.task_penalties") || "Task Penalties"}>
      <TaskPenaltyList t={t} lng={lng} />
    </ContentLayout>
  );
}
