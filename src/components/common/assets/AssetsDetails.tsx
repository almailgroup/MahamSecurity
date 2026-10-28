"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { getAssetByIdApi } from "@/actions/assetAction";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import AssetFormModal from "@/modals/AssetFormModal";
import AssignAssetsModal from "@/modals/AssignAssetsModal";
import ReturnAssetModal from "@/modals/ReturnAssetModal";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import AssetActionButtons from "./AssetActionButtons";
import AssetHistoryTimeline from "./AssetHistoryTimeline";
import {
  assetImageUrl,
  assignmentLevelLabel,
  categoryLabel,
  conditionLabel,
  statusBadgeVariant,
  statusLabel,
} from "./assetPresentation";

interface Props {
  t: (key: string) => string;
  lng: string;
}

const AssetsDetails = ({ t, lng }: Props) => {
  const router = useRouter();
  const params = useParams() as { webUser: string };
  const { webUser } = params;
  const searchParams = useSearchParams();
  const assetId = searchParams?.get("id");
  const queryClient = useQueryClient();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = Number(adminData?.userType);
  const isSiteActor = userType === UserType.SITE_SUPERVISOR;
  const companyTimezone = adminData?.attendanceTimezone || "UTC";
  const { permissions } = permissionProvider();

  const [formOpen, setFormOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<"assign" | "reassign">("assign");
  const [returnOpen, setReturnOpen] = useState(false);
  const [imagePreviewModal, setImagePreviewModal] = useState(false);
  const [imagePreviewLink, setImagePreviewLink] = useState("");

  const canView = userType !== UserType.COMPANY_ROLE || permissions.includes("asset_view");
  const canUpdate =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_update"));
  const canDelete =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_delete"));
  // Site management: list + detail only. Site supervisor / company can assign.
  const canAssign =
    isSiteActor ||
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_assign"));
  const canToggleStatus =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_update"));
  const canReassign =
    isSiteActor ||
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_assign"));

  const { data: assetRes, isFetching } = useQuery(
    ["assetDetails", assetId],
    async () => {
      if (!assetId) return null;
      return getAssetByIdApi(assetId);
    },
    { enabled: !!assetId, refetchOnWindowFocus: false }
  );

  const refresh = () => {
    queryClient.invalidateQueries(["assetDetails", assetId]);
    queryClient.invalidateQueries(["assetsList"]);
  };

  if (isFetching) {
    return (
      <div className="flex justify-center items-center py-40">
        <Loader className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground bg-card border border-border rounded-xl">
        <AlertCircle className="w-12 h-12 mb-3 text-destructive" />
        <p className="text-lg font-medium">{t("common.not_authorized")}</p>
      </div>
    );
  }

  const asset = assetRes?.data;
  if (!asset) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground bg-card border border-border rounded-xl">
        <AlertCircle className="w-12 h-12 mb-3 text-destructive" />
        <p className="text-lg font-medium">{t("asset.not_found")}</p>
      </div>
    );
  }

  const assignment = asset.activeAssignment;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AssetActionButtons
          asset={asset}
          t={t}
          userType={userType}
          canUpdate={canUpdate}
          canAssign={canAssign}
          canToggleStatus={canToggleStatus}
          canDelete={canDelete}
          canReassign={canReassign}
          onEdit={() => setFormOpen(true)}
          onAssign={() => {
            setAssignMode("assign");
            setAssignOpen(true);
          }}
          onReassign={() => {
            setAssignMode("reassign");
            setAssignOpen(true);
          }}
          onReturn={() => setReturnOpen(true)}
          onSuccess={refresh}
          onDeleted={() => router.push(`/${lng}/${webUser}/assets/list`)}
        />
        <Button
          variant="ghost"
          className="flex items-center gap-1"
          onClick={() => router.push(`/${lng}/${webUser}/assets/list`)}
        >
          <ArrowLeft size={18} />
          {t("common.back")}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h2 className="text-xl font-bold">{asset.name}</h2>
              <p className="text-sm text-muted-foreground">{asset.serialNumber || "-"}</p>
            </div>
            <Badge variant={statusBadgeVariant(asset.status)}>{statusLabel(t, asset.status)}</Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{t("asset.category")}</p>
              <p className="font-medium">{categoryLabel(t, asset.category, asset.categoryName)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t("asset.condition")}</p>
              <p className="font-medium">{conditionLabel(t, asset.condition)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t("asset.current_holder")}</p>
              <p className="font-medium">
                {asset.currentGuardName ||
                  asset.currentSupervisorName ||
                  asset.currentSiteName ||
                  t("asset.company_pool")}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t("asset.site")}</p>
              <p className="font-medium">{asset.currentSiteName || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t("asset.created_by")}</p>
              <p className="font-medium">{asset.addedByName || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t("asset.created_date")}</p>
              <p className="font-medium">
                {formatDateInTimezone(asset.createdAt, companyTimezone, "DD-MM-YYYY HH:mm")}
              </p>
            </div>
          </div>
          {asset.description && (
            <div>
              <p className="text-sm text-muted-foreground mb-1">{t("asset.description")}</p>
              <p>{asset.description}</p>
            </div>
          )}
          {assignment && (
            <div className="border-t border-border pt-4">
              <p className="text-sm text-muted-foreground mb-1">{t("asset.active_assignment")}</p>
              <p className="font-medium">{assignmentLevelLabel(t, assignment.level)}</p>
            </div>
          )}
          {Array.isArray(asset.photos) && asset.photos.length > 0 && (
            <div className="border-t border-border pt-4">
              <h4 className="text-sm font-medium text-muted-foreground mb-2">{t("asset.photos")}</h4>
              <div className="flex flex-wrap gap-2">
                {asset.photos.map((file: any, index: number) => {
                  const href = assetImageUrl(file.fileUrl || file.path);
                  const thumbHref =
                    assetImageUrl(file.thumbnail) || href;
                  return href ? (
                    <button
                      type="button"
                      key={`${href}-${index}`}
                      title={file.name || `Photo ${index + 1}`}
                      className="relative h-20 w-20 overflow-hidden rounded-lg border border-border"
                      onClick={() => {
                        setImagePreviewLink(href);
                        setImagePreviewModal(true);
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbHref}
                        alt={file.name || `Photo ${index + 1}`}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          if (href && e.currentTarget.src !== href) {
                            e.currentTarget.src = href;
                          }
                        }}
                      />
                    </button>
                  ) : null;
                })}
              </div>
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl p-6">
          <h3 className="font-semibold mb-4">{t("asset.history")}</h3>
          <AssetHistoryTimeline
            entries={asset.history || []}
            t={t}
            className="max-h-[520px] overflow-y-auto pe-1"
          />
        </div>
      </div>

      <AssetFormModal
        open={formOpen}
        close={() => setFormOpen(false)}
        t={t}
        editData={asset}
        onSuccess={refresh}
      />
      <AssignAssetsModal
        open={assignOpen}
        close={() => setAssignOpen(false)}
        t={t}
        defaultAsset={asset}
        isSiteActor={isSiteActor}
        mode={assignMode}
        onSuccess={refresh}
      />
      <ReturnAssetModal
        open={returnOpen}
        close={() => setReturnOpen(false)}
        t={t}
        asset={asset}
        userType={userType}
        onSuccess={refresh}
      />
      {imagePreviewModal && (
        <ImagePreviewModal
          modalOpen={imagePreviewModal}
          modelClose={() => {
            setImagePreviewLink("");
            setImagePreviewModal(false);
          }}
          imagePreview={imagePreviewLink}
        />
      )}
    </div>
  );
};

export default AssetsDetails;
