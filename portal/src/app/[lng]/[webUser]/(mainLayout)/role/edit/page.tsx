"use client";

import RoleEdit from "@/components/common/role/RoleEdit";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function RoleEditpage({ }: Props) {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("role.edit_role")}>
            <RoleEdit t={t} lng={lng} />
        </ContentLayout>
    );
}
