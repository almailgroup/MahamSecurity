"use client";
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { Badge } from "@/components/ui/badge";

interface Site {
   _id: string;
   name: string;
}

interface InstructionData {
   _id: string;
   site?: Site;
   title: string;
   description?: string;
   image?: string;
   isActive?: number;
}

interface Props {
   open: boolean;
   close: () => void;
   editData: InstructionData | null;
   t: (key: string) => string;
}

const DetailRow = ({
   label,
   children,
   stacked = false,
}: {
   label: string;
   children: React.ReactNode;
   stacked?: boolean;
}) => (
   <div className={stacked ? "space-y-1.5 min-w-0" : "flex min-w-0 gap-3"}>
      <div
         className={
            stacked
               ? "text-sm font-medium text-muted-foreground"
               : "w-1/3 shrink-0 text-sm font-medium text-muted-foreground"
         }
      >
         {label}
      </div>
      <div className={stacked ? "min-w-0 text-sm text-foreground" : "w-2/3 min-w-0 text-sm text-foreground"}>
         {children}
      </div>
   </div>
);

const InstructionViewModal: React.FC<Props> = ({ open, close, editData, t }) => {
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const isSiteLogin = adminData?.userType === UserType.SITE_MANAGEMENT;
   useHeadlessDialogEscapeClose(open && !!editData, close);

   if (!editData) return null;

   return (
      <Dialog
         open={open}
         onOpenChange={(v) => {
            if (!v) close();
         }}
      >
         <DialogContent className="max-w-lg overflow-hidden">
            <DialogHeader>
               <DialogTitle>{t("instruction.view_instruction")}</DialogTitle>
            </DialogHeader>

            <div className="dialog-body min-w-0 overflow-hidden">
               <div className="space-y-5 px-6 py-4 min-w-0">
                  {!isSiteLogin && (
                     <DetailRow label={t("instruction.site")}>
                        <p className="break-words whitespace-pre-wrap">
                           {editData.site?.name?.trim() || t("general_module.no_site_assigned")}
                        </p>
                     </DetailRow>
                  )}

                  <DetailRow label={t("instruction.title")}>
                     <p className="break-words whitespace-pre-wrap font-medium">
                        {editData.title?.trim() || "-"}
                     </p>
                  </DetailRow>

                  <DetailRow label={t("instruction.description")} stacked>
                     {editData.description ? (
                        <div
                           className="max-h-[280px] overflow-y-auto overflow-x-hidden rounded-md border bg-muted/20 p-3 break-words
                              prose prose-sm max-w-none dark:prose-invert leading-relaxed
                              [&_*]:max-w-full [&_*]:break-words [&_img]:max-w-full
                              [&_*]:text-foreground [&_a]:text-primary"
                           dangerouslySetInnerHTML={{ __html: editData.description }}
                        />
                     ) : (
                        <p className="text-muted-foreground italic">
                           {t("instruction.no_description_available") || "-"}
                        </p>
                     )}
                  </DetailRow>

                  {typeof editData.isActive !== "undefined" && (
                     <DetailRow label={t("common.status")}>
                        <Badge variant={editData.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                           {editData.isActive === 1 ? t("common.active") : t("common.inactive")}
                        </Badge>
                     </DetailRow>
                  )}
               </div>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default InstructionViewModal;
