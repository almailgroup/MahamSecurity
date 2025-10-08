
'use client';
import { Metadata } from "next";
import TaskList from "@/components/common/task/TaskList";
import { ContentLayout } from "@/components/layout/contentLayout";

import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

export default function TaskPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")


  return (
    <ContentLayout title={t("task.task_list")}>
      <TaskList t={t} lng={lng} />
    </ContentLayout>
  );
}
