"use client";

import { FC, useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, Check, AlertTriangle, User, Shield } from "lucide-react";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { getGuardByIdApi } from "@/actions/authAction";
import { actionProfileUpdateRequestApi, ProfileUpdateRequestPayload } from "@/actions/profileUpdateRequestAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType, ProfileUpdateStatus } from "@/actions/clientCommon";
import moment from "moment";
import Image from "next/image";
import { z } from "zod";
import Swal from "sweetalert2";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

interface Props {
  open: boolean;
  close: () => void;
  editData: ProfileUpdateRequestPayload | null;
  t: (key: string) => string;
}

const ProfileUpdateRequestModal: FC<Props> = ({ open, close, editData, t }) => {
  const queryClient = useQueryClient();
  const { permissions } = permissionProvider();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const [btnLoading, setBtnLoading] = useState(false);
  const [isRejectMode, setIsRejectMode] = useState(false);

  // Fetch current guard details
  const { data: guardData, isLoading: isGuardLoading } = useQuery(
    useMemo(() => ["get-guard-details-for-comparison", editData?.guardId?._id], [editData?.guardId?._id]),
    async () => {
      const response = await getGuardByIdApi(editData!.guardId._id, true);
      if (response?.status === 2) {
        handleApiError(response);
      }
      return response?.data;
    },
    {
      enabled: open && !!editData?.guardId?._id,
      refetchOnWindowFocus: false,
    }
  );

  // Check if supervisor/company has access to action the request
  const canAction = useMemo(() => {
    if (!editData || editData.status !== ProfileUpdateStatus.PENDING) return false;
    
    // Site supervisor validation
    if (adminData.userType === UserType.SITES) {
      return editData.siteStatus === ProfileUpdateStatus.PENDING;
    }

    // Company / company supervisor validation
    if ([UserType.COMPANY, UserType.SUPERVISOR].includes(adminData.userType)) {
      // If supervisor, check for specific action permission
      if (adminData.userType === UserType.SUPERVISOR && !permissions.includes("request_profile_status_action")) {
        return false;
      }
      // Ensure site approval (or auto transfer) is done before company actions
      const isSiteApproved = editData.siteStatus === ProfileUpdateStatus.APPROVED || editData.siteStatus === ProfileUpdateStatus.AUTO_TRANSFERRED;
      return isSiteApproved && editData.companyStatus === ProfileUpdateStatus.PENDING;
    }

    return false;
  }, [editData, adminData.userType, permissions]);

  // Mutations
  const { mutateAsync: actionRequestApi } = useMutation(
    async (payload: { action: number; rejectionReason?: string }) => {
      return await actionProfileUpdateRequestApi(editData!._id, payload);
    },
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data?.error, setFieldError);
        } else {
          toast.success(data?.message || t(formik.values.action === 1 ? "profile_request.approve_success" : "profile_request.reject_success"));
          handleClose();
          queryClient.invalidateQueries(["profile-update-requests"]);
        }
        setBtnLoading(false);
      },
      onError: (error: any) => {
        toast.error(error?.message || t("profile_request.failed_to_action"));
        setBtnLoading(false);
      },
    }
  );

  const schema = z.object({
    action: z.number(),
    rejectionReason: z.string().trim().optional().refine((val) => {
      // If action is REJECT (2), rejectionReason is required
      if (formik.values.action === 2) {
        return val && val.length > 0;
      }
      return true;
    }, {
      message: t("profile_request.rejection_reason_required"),
    }),
  });

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      action: 1, // 1 for approve, 2 for reject
      rejectionReason: "",
    },
    validateOnBlur: false,
    validate: createZodValidator(schema),
    onSubmit: async (values) => {
      setBtnLoading(true);
      try {
        await actionRequestApi({
          action: values.action,
          rejectionReason: values.action === 2 ? values.rejectionReason : undefined,
        });
      } catch (error) {
        setBtnLoading(false);
      }
    },
  });

  const { handleSubmit, resetForm, getFieldProps, setFieldError, values, setFieldValue } = formik;

  const handleClose = () => {
    close();
    resetForm();
    setIsRejectMode(false);
    setBtnLoading(false);
  };

  useHeadlessDialogEscapeClose(open, handleClose);

  // Helper to format values for display
  const formatVal = (key: string, val: any, isDate?: boolean) => {
    if (val === null || val === undefined || val === "") return "-";
    if (isDate) {
      return moment(val).format("DD/MM/YYYY");
    }
    return String(val);
  };

  // Setup the list of fields to compare
  const comparisonList = useMemo(() => {
    if (!editData || !guardData) return [];

    const FIELDS_CONFIG = [
      { key: "name", labelKey: "name", isUserField: true },
      { key: "email", labelKey: "email", isUserField: true },
      { key: "mobile", labelKey: "mobile", isUserField: true },
      { key: "gender", labelKey: "gender" },
      { key: "dateOfBirth", labelKey: "dateOfBirth", isDate: true },
      { key: "height", labelKey: "height" },
      { key: "weight", labelKey: "weight" },
      { key: "notes", labelKey: "notes" },
      { key: "nationality", labelKey: "nationality" },
      { key: "civilId", labelKey: "civilId" },
      { key: "civilIdExpiryDate", labelKey: "civilIdExpiryDate", isDate: true },
      { key: "passportNumber", labelKey: "passportNumber" },
      { key: "passportExpiryDate", labelKey: "passportExpiryDate", isDate: true },
      { key: "drivingLicence", labelKey: "drivingLicence" },
      { key: "drivingLicenceExpiryDate", labelKey: "drivingLicenceExpiryDate", isDate: true },
      { key: "qualification", labelKey: "qualification" },
      { key: "experience", labelKey: "experience" },
    ];

    const list: any[] = [];

    FIELDS_CONFIG.forEach((cfg) => {
      const requestedVal = (editData as any)[cfg.key];
      // Only include fields that are in the request payload
      if (requestedVal !== undefined && requestedVal !== null) {
        const currentVal = cfg.isUserField ? guardData[cfg.key] : guardData.guard?.[cfg.key];
        list.push({
          label: t(`profile_request.${cfg.labelKey}`),
          current: formatVal(cfg.key, currentVal, cfg.isDate),
          requested: formatVal(cfg.key, requestedVal, cfg.isDate),
          isChanged: String(currentVal) !== String(requestedVal),
        });
      }
    });

    // Handle address specifically
    if (editData.presentAddress) {
      const reqAddr = editData.presentAddress;
      const currAddr = guardData.guard?.presentAddress || {};
      const addressKeys = ["fullAddress", "country", "state", "city", "street", "zipCode"];
      
      addressKeys.forEach((k) => {
        const requestedVal = (reqAddr as any)[k];
        if (requestedVal !== undefined && requestedVal !== null) {
          const currentVal = (currAddr as any)[k];
          list.push({
            label: `${t("profile_request.fullAddress")} (${t(`profile_request.${k}`) || k})`,
            current: formatVal(k, currentVal),
            requested: formatVal(k, requestedVal),
            isChanged: String(currentVal) !== String(requestedVal),
          });
        }
      });
    }

    return list;
  }, [editData, guardData, t]);

  const showProfileImageRow = editData?.profileImage !== undefined && editData?.profileImage !== null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl border border-border bg-background">
        <DialogHeader className="border-b border-border pb-4">
          <DialogTitle className="text-xl font-bold flex items-center gap-2 text-foreground">
            <Shield className="w-5 h-5 text-primary" />
            {t("profile_request.request_details")}
          </DialogTitle>
        </DialogHeader>

        {isGuardLoading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">{t("general_module.na")}</p>
          </div>
        ) : (
          <div className="dialog-body py-4 space-y-6">
            {/* Guard/Request Basic Info Card */}
            <div className="bg-card/50 rounded-xl p-4 border border-border/80 grid grid-cols-1 md:grid-cols-3 gap-4 shadow-sm backdrop-blur-sm">
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  {t("general_module.guard")}
                </span>
                <span className="text-base font-bold text-foreground">
                  {editData?.guardId?.name || t("general_module.na")}
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  {t("general_module.site")}
                </span>
                <span className="text-base font-semibold text-foreground">
                  {editData?.siteId?.name || t("general_module.na")}
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  {t("general_module.status")}
                </span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mt-1 ${
                  editData?.status === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400" :
                  editData?.status === 1 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400" :
                  "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
                }`}>
                  {editData?.status === 0 ? t("profile_request.pending") :
                   editData?.status === 1 ? t("profile_request.approved") :
                   t("profile_request.rejected")}
                </span>
              </div>
            </div>

            {/* Profile Image Comparison */}
            {showProfileImageRow && (
              <div className="bg-card rounded-xl p-6 border border-border shadow-sm">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
                  {t("profile_request.profile_image")}
                </h3>
                <div className="grid grid-cols-2 gap-6 items-center justify-items-center">
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs text-muted-foreground font-medium">{t("profile_request.current_value")}</span>
                    <div className="relative w-28 h-28 rounded-full overflow-hidden border-2 border-border shadow-md bg-muted flex items-center justify-center">
                      {guardData?.profileImage ? (
                        <Image
                          src={`${BASE_URL}/${guardData.profileImage}`}
                          alt="Current Profile"
                          width={112}
                          height={112}
                          className="w-full h-full object-cover object-center"
                        />
                      ) : (
                        <User className="w-12 h-12 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs text-primary font-medium">{t("profile_request.requested_value")}</span>
                    <div className="relative w-28 h-28 rounded-full overflow-hidden border-2 border-primary/50 shadow-md bg-muted flex items-center justify-center">
                      {editData?.profileImage ? (
                        <Image
                          src={`${BASE_URL}/${editData.profileImage}`}
                          alt="Requested Profile"
                          width={112}
                          height={112}
                          className="w-full h-full object-cover object-center"
                        />
                      ) : (
                        <User className="w-12 h-12 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Side-by-Side Values Comparison Table */}
            <div className="border border-border rounded-xl overflow-hidden shadow-sm">
              <table className="min-w-full divide-y divide-border">
                <thead className="bg-muted/50">
                  <tr>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider w-[30%]">
                      {t("profile_request.field")}
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider w-[35%]">
                      {t("profile_request.current_value")}
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider w-[35%]">
                      {t("profile_request.requested_value")}
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-card divide-y divide-border/60">
                  {comparisonList.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-sm text-muted-foreground italic">
                        {t("general_module.no_data_found")}
                      </td>
                    </tr>
                  ) : (
                    comparisonList.map((item, idx) => (
                      <tr key={idx} className="hover:bg-muted/10 transition-colors">
                        <td className="px-6 py-4 text-sm font-semibold text-foreground">
                          {item.label}
                        </td>
                        <td className="px-6 py-4 text-sm text-muted-foreground break-all">
                          {item.current}
                        </td>
                        <td className={`px-6 py-4 text-sm font-medium break-all ${
                          item.isChanged 
                            ? "text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20" 
                            : "text-foreground"
                        }`}>
                          {item.requested}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Show Rejection Reason if already rejected */}
            {editData?.status === ProfileUpdateStatus.REJECTED && editData?.rejectionReason && (
              <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-xl p-4 flex gap-3 items-start">
                <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-rose-800 dark:text-rose-400">
                    {t("profile_request.rejection_reason")}
                  </h4>
                  <p className="text-sm text-rose-700 dark:text-rose-300/95 mt-1 break-all">
                    {editData.rejectionReason}
                  </p>
                </div>
              </div>
            )}

            {/* Rejection Form Field if in Action mode */}
            {isRejectMode && (
              <FormikProvider value={formik}>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4 border-t border-border">
                  <div>
                    <label className="block text-sm font-semibold text-foreground mb-2">
                      {t("profile_request.rejection_reason")} <span className="text-red-500">*</span>
                    </label>
                    <Input
                      id="rejectionReason"
                      type="text"
                      placeholder={t("profile_request.rejection_reason")}
                      {...getFieldProps("rejectionReason")}
                      className="w-full"
                    />
                    <ErrorMessage
                      name="rejectionReason"
                      component="span"
                      className="pt-1 text-red-600 text-xs font-medium block"
                    />
                  </div>
                  <div className="flex gap-3 justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsRejectMode(false)}
                      disabled={btnLoading}
                    >
                      {t("general_module.back")}
                    </Button>
                    <Button
                      type="submit"
                      variant="danger"
                      disabled={btnLoading}
                      onClick={() => setFieldValue("action", 2)}
                    >
                      {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("general_module.rejected")}
                    </Button>
                  </div>
                </form>
              </FormikProvider>
            )}
          </div>
        )}

        {/* Footer actions */}
        {!isRejectMode && (
          <DialogFooter className="border-t border-border pt-4 gap-2">
            <Button variant="outline" onClick={handleClose} disabled={btnLoading}>
              {t("general_module.back")}
            </Button>
            {canAction && (
              <>
                <Button
                  variant="danger"
                  onClick={() => setIsRejectMode(true)}
                  disabled={btnLoading}
                >
                  {t("general_module.rejected")}
                </Button>
                <Button
                  variant="default"
                  onClick={async () => {
                    Swal.fire({
                      title: t("profile_request.approve_confirm_title") || t("common.are_you_sure"),
                      text: t("profile_request.approve_confirm_text"),
                      icon: "warning",
                      showCancelButton: true,
                      confirmButtonColor: "#10b981",
                      cancelButtonColor: "#6b7280",
                      confirmButtonText: t("common.yes") || "Yes",
                      cancelButtonText: t("common.cancel") || "Cancel",
                    }).then((result) => {
                      if (result.isConfirmed) {
                        setFieldValue("action", 1);
                        setFieldValue("rejectionReason", "");
                        formik.submitForm();
                      }
                    });
                  }}
                  disabled={btnLoading}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("general_module.approved")}
                </Button>
              </>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ProfileUpdateRequestModal;
