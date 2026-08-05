"use client";
import TaskDetailList from "@/components/common/task/TaskDetail";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function TaskDetailsListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("task.task_detail")}>
      <TaskDetailList t={t} lng={lng} />
    </ContentLayout>
  );
}
