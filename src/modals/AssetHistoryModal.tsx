"use client";

import type { FC } from "react";
import { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ModalLoader } from "@/components/common/loader2";
import { useQuery } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { getAssetByIdApi } from "@/actions/assetAction";
import AssetHistoryTimeline, {
  type AssetHistoryEntry,
} from "@/components/common/assets/AssetHistoryTimeline";

type Props = {
  open: boolean;
  close: () => void;
  assetId: string;
  assetName: string;
  t: (key: string, options?: any) => string;
};

const AssetHistoryModal: FC<Props> = ({ open, close, assetId, assetName, t }) => {
  useHeadlessDialogEscapeClose(open, close);

  const { data, isFetching, isError } = useQuery(
    useMemo(() => ["asset-history", assetId], [assetId]),
    async () => {
      const response = await getAssetByIdApi(assetId);
      if (response?.status == 2) {
        throw new Error(response?.error?.error || t("asset.history_load_failed"));
      }
      return response?.data;
    },
    {
      enabled: open && !!assetId,
      refetchOnWindowFocus: false,
    }
  );

  const entries = (data?.history ?? []) as AssetHistoryEntry[];

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("asset.history")}</DialogTitle>
          {assetName ? (
            <p className="mt-1 truncate text-sm font-normal text-muted-foreground" title={assetName}>
              {assetName}
            </p>
          ) : null}
        </DialogHeader>
        <div className="px-6 py-4">
          {isFetching ? (
            <ModalLoader />
          ) : isError ? (
            <p className="py-8 text-center text-sm text-red-600">{t("asset.history_load_failed")}</p>
          ) : (
            <AssetHistoryTimeline entries={entries} t={t} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AssetHistoryModal;
