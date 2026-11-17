"use client";

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { X, Timer, Loader, CircleCheck, CircleX } from "lucide-react";
import DateItem, { type LeaveDate } from "@/components/common/leave/DateItem";
import { Button } from "@/components/ui/button";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { applyLeave, type ApplyLeavePayload, type LeavePayload } from "@/actions/leaveAction";
import { getGuardLeaveBalances, type GuardLeaveBalance } from "@/actions/guardLeavePolicyAction";
import { getGuardList, getGuardByIdApi } from "@/actions/authAction";
import { siteSupervisorList, getOneSiteSupervisor } from "@/actions/siteSupervisorAction";
import { schedulingListApi, siteSchedulingList } from "@/actions/schedulingAction";
import { UserType } from "@/actions/clientCommon";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmployeeSelectOption } from "@/components/common/EmployeeSelectOption";
// Legacy annual leave settings (Paid/Unpaid/Comp/Floater) — use guard leave policy snapshot instead.
// import { getLeaveSetting } from "@/actions/profileAction";
import { Textarea } from "@/components/ui/textarea";
import { format, eachDayOfInterval, isValid } from "date-fns";
import { applyLeaveValidationSchema, editLeaveValidationSchema } from "@/validation/validations";
import Image from "next/image";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import {
   buildS3ThumbnailKey,
   mapUploadedDocumentsWithThumbnails,
   s3PublicUrl,
} from "@/helpers/s3ThumbnailHelper";
import IconPdf from "@/components/icons/IconPdf";
import { usePathname, useRouter } from "next/navigation";
import moment from "moment";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone, formatPickerDateAsYmd, getTimezoneCurrentDate, getTimezoneTodayLocalDate, toCompanyTimezoneLocalDate } from "@/helpers/timezoneHelper";
import FileUploader from "@/components/ui/FileUploader";
import {
   isLeaveTypeEligibleByJoinDate,
   resolveAdvanceNoticeRule,
   validateLeavePolicyRulesClient,
} from "@/utils/leavePolicyRulesUtils";
import {
   buildLeaveEntriesFromDateStrings,
   calculateLeaveDaysFromEntries,
   filterWeekOffLeaveEntries,
   filterScheduleLeaveEntries,
   getLeaveDateRejectMessage,
   normalizeLeaveDateToYmd,
   normalizeLeaveEntriesToYmd,
   resolveLeaveDateRejectReason,
   type GuardScheduleWindow,
} from "@/helpers/leaveWeekOffHelper";
import { sanitizeWeekOffDays } from "@/lib/weekOffDays";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
const EMPTY_GUARD_SCHEDULES: GuardScheduleWindow[] = [];

type LeaveFormAttachment = {
   file?: File;
   _id?: string;
   path?: string;
   name?: string;
   size?: number;
   type?: string;
   thumbnail?: string | null;
};

type ApplyLeaveFormValues = {
   _id: string;
   assigneeId: string;
   companyLeaveTypeId: string;
   reason: string;
   leaveDate: LeaveDate[];
   attachments: LeaveFormAttachment[];
   removeAttachments: string[];
   fromDate: string;
   toDate: string;
};

const countLeaveAttachments = (attachments: LeaveFormAttachment[]) =>
   attachments.filter((item) => item.file instanceof File || Boolean(item._id)).length;

const resolveLeaveUserRef = (leave: LeavePayload | null | undefined) => {
   if (!leave) return null;
   const siteListUser = (leave as LeavePayload & { user?: LeavePayload["userId"] }).user;
   return leave.userId ?? siteListUser ?? null;
};

const resolveLeaveGuardId = (leave: LeavePayload | null | undefined): string => {
   const userRef = resolveLeaveUserRef(leave);
   if (!userRef) return "";
   if (typeof userRef === "string") return userRef;
   return userRef._id ?? "";
};

const resolveLeaveGuardName = (leave: LeavePayload | null | undefined): string => {
   const userRef = resolveLeaveUserRef(leave);
   if (!userRef || typeof userRef === "string") return "";
   return userRef.name ?? "";
};

const resolveLeaveSubjectUserType = (leave: LeavePayload | null | undefined): number | undefined => {
   const userRef = resolveLeaveUserRef(leave);
   if (!userRef || typeof userRef === "string") return undefined;
   return userRef.userType;
};

const resolveLeaveTypeId = (leave: LeavePayload | null | undefined): string => {
   if (!leave) return "";
   const raw = leave.companyLeaveTypeId as unknown;
   if (!raw) return "";
   if (typeof raw === "string") return raw;
   if (typeof raw === "object" && raw !== null && "_id" in raw) {
      return String((raw as { _id: string })._id);
   }
   return String(raw);
};

const buildEditLeaveTypeOption = (
   editData: LeavePayload,
   snapshotBalances: GuardLeaveBalance[]
): GuardLeaveBalance | null => {
   if (editData.leaveCode) {
      const fromCode = snapshotBalances.find((balance) => balance.leaveCode === editData.leaveCode);
      if (fromCode) return fromCode;
   }

   const typeId = resolveLeaveTypeId(editData);
   if (typeId) {
      const fromBalances = snapshotBalances.find(
         (balance) => String(balance.companyLeaveTypeId) === typeId
      );
      if (fromBalances) {
         return fromBalances;
      }
   }

   return null;
};

type ApplyLeaveModalProps = {
   open: boolean;
   close: () => void;
   editData: LeavePayload | null;
   t: TranslationFunction;
   /** Prefill Assignee Type from Leave List Employees / Site Supervisors tab */
   defaultAssigneeUserType?: number;
};

const resolveDefaultAssigneeUserType = (value?: number) =>
   value === UserType.SITE_SUPERVISOR ? UserType.SITE_SUPERVISOR : UserType.GUARD;

const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({
   open,
   close,
   editData,
   t,
   defaultAssigneeUserType,
}) => {
   const queryClient = useQueryClient();
   const [loading, setLoading] = useState(false);
   const [status, setStatus] = useState<"Fullday" | "Custom">("Fullday");
   const [daysDifference, setDaysDifference] = useState<number>(0);
   const [leaveData, setLeaveData] = useState<LeaveDate[]>([]);
   const [btnLoading, setBtnLoading] = useState(false);
   const [selectedGuardId, setSelectedGuardId] = useState<string>("");
   const [assigneeUserType, setAssigneeUserType] = useState<number>(() =>
      resolveDefaultAssigneeUserType(defaultAssigneeUserType)
   );
   const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
   const [toDate, setToDate] = useState<Date | undefined>(undefined);
   const [dateRange, setDateRange] = useState<string[]>([]);
   const [isInitialized, setIsInitialized] = useState(false);
   const leavePolicyContextRef = useRef({
      guardJoinDate: undefined as Date | undefined,
      snapshotBalances: [] as GuardLeaveBalance[],
      leaveData: [] as LeaveDate[],
      fromDate: undefined as Date | undefined,
      daysDifference: 0,
      isSelfLeaveApplicant: false,
   });
   const pathname = usePathname();
   const router = useRouter();
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const loggedInUserType = Number(adminData?.userType);
   /** Guard / Site Supervisor applying their own leave (no person picker; omit assigneeId). */
   const isSelfLeaveApplicant =
      loggedInUserType === UserType.GUARD || loggedInUserType === UserType.SITE_SUPERVISOR;
   const companyTimezone = adminData?.attendanceTimezone ?? "";
   const isAdminLeaveActor = [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT].includes(
      loggedInUserType
   );
   const showPersonPicker = isAdminLeaveActor && !isSelfLeaveApplicant;
   const isEditMode = Boolean(editData?._id);
   const editGuardId = useMemo(() => resolveLeaveGuardId(editData), [editData]);
   const todayInCompanyTz = getTimezoneTodayLocalDate(companyTimezone);

   const isImage = (filename: string) =>
      [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename?.toLowerCase().endsWith(ext));

   const isSiteLeaveActor = loggedInUserType === UserType.SITE_MANAGEMENT;
   const isSsSubject =
      assigneeUserType === UserType.SITE_SUPERVISOR ||
      (isSelfLeaveApplicant && loggedInUserType === UserType.SITE_SUPERVISOR);
   /** Site actors filter by schedule windows; SS subjects always use schedule windows. */
   const useScheduleWindows = isSiteLeaveActor || isSsSubject;

   const { data: guardData, isFetching: guardFetching } = useQuery(
      useMemo(
         () => ["guard-list", adminData?.userType, adminData?._id, isEditMode],
         [adminData?.userType, adminData?._id, isEditMode]
      ),
      async () => {
         const response = await getGuardList({
            isActive: "1",
            isPermission: true,
         });

         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }

         return Array.isArray(response?.data) ? response.data : [];
      },
      {
         enabled: showPersonPicker,
         refetchOnWindowFocus: false,
      }
   );

   const { data: siteSupervisorData, isFetching: siteSupervisorFetching } = useQuery(
      useMemo(
         () => ["leave-site-supervisor-list", adminData?.userType, adminData?._id],
         [adminData?.userType, adminData?._id]
      ),
      async () => {
         const response = await siteSupervisorList({
            isActive: "1",
            page: 1,
            limit: 500,
            isPermission: true,
         });
         if (response?.status === 2) {
            handleApiError(response);
            return [];
         }
         return Array.isArray(response?.data) ? response.data : [];
      },
      {
         enabled: showPersonPicker,
         refetchOnWindowFocus: false,
      }
   );

   const personOptions = useMemo(() => {
      if (assigneeUserType === UserType.SITE_SUPERVISOR) {
         return Array.isArray(siteSupervisorData) ? siteSupervisorData : [];
      }
      return Array.isArray(guardData) ? guardData : [];
   }, [assigneeUserType, guardData, siteSupervisorData]);

   const personListFetching =
      assigneeUserType === UserType.SITE_SUPERVISOR ? siteSupervisorFetching : guardFetching;

   const editGuardName = useMemo(() => {
      const nameFromLeave = resolveLeaveGuardName(editData);
      if (nameFromLeave) return nameFromLeave;
      const fromGuards = Array.isArray(guardData)
         ? guardData.find((guard: { _id: string; name?: string }) => guard._id === editGuardId)?.name
         : undefined;
      if (fromGuards) return fromGuards;
      const fromSupervisors = Array.isArray(siteSupervisorData)
         ? siteSupervisorData.find(
              (supervisor: { _id: string; name?: string }) => supervisor._id === editGuardId
           )?.name
         : undefined;
      return fromSupervisors ?? "";
   }, [editData, editGuardId, guardData, siteSupervisorData]);

   useEffect(() => {
      if (!editGuardId) return;
      setSelectedGuardId(editGuardId);
      const subjectType = resolveLeaveSubjectUserType(editData);
      if (subjectType === UserType.SITE_SUPERVISOR || subjectType === UserType.GUARD) {
         setAssigneeUserType(subjectType);
         return;
      }
      // Infer subject type when leave payload omits userType
      const inSsList = Array.isArray(siteSupervisorData)
         ? siteSupervisorData.some((supervisor: { _id: string }) => supervisor._id === editGuardId)
         : false;
      if (inSsList) {
         setAssigneeUserType(UserType.SITE_SUPERVISOR);
      }
   }, [editGuardId, editData, siteSupervisorData]);

   // Self-apply: pin subject to logged-in user (no person picker).
   useEffect(() => {
      if (!isSelfLeaveApplicant || editData || !adminData?._id) return;
      setSelectedGuardId(adminData._id);
      setAssigneeUserType(
         loggedInUserType === UserType.SITE_SUPERVISOR ? UserType.SITE_SUPERVISOR : UserType.GUARD
      );
   }, [isSelfLeaveApplicant, editData, adminData?._id, loggedInUserType]);

   const { data: leaveBalancesResponse, isFetching: balancesFetching } = useQuery(
      useMemo(() => ["guard-leave-balances", selectedGuardId], [selectedGuardId]),
      async () => {
         if (!selectedGuardId) return null;
         const response = await getGuardLeaveBalances(selectedGuardId, true);
         if (response?.status === 2) {
            return null;
         }
         return response?.data as { leaveBalances: GuardLeaveBalance[] } | null;
      },
      {
         enabled: !!selectedGuardId,
         refetchOnWindowFocus: false,
      }
   );

   const snapshotBalances = leaveBalancesResponse?.leaveBalances ?? [];

   const selectedGuardData = useMemo(() => {
      if (isSsSubject) {
         return Array.isArray(siteSupervisorData)
            ? siteSupervisorData.find((supervisor: { _id: string }) => supervisor._id === selectedGuardId)
            : null;
      }
      if (Array.isArray(guardData)) {
         return guardData.find((guard: { _id: string }) => guard._id === selectedGuardId);
      }
      if (guardData && guardData._id === selectedGuardId) {
         return guardData;
      }
      return null;
   }, [guardData, isSsSubject, selectedGuardId, siteSupervisorData]);

   const { data: selectedGuardProfile } = useQuery(
      useMemo(() => ["guard-profile-weekoff", selectedGuardId], [selectedGuardId]),
      async () => {
         if (!selectedGuardId) return null;
         const response = await getGuardByIdApi(selectedGuardId, true);
         if (response?.status === 2) return null;
         return response?.data ?? null;
      },
      {
         enabled: Boolean(selectedGuardId) && !isSsSubject,
         refetchOnWindowFocus: false,
         staleTime: 5 * 60 * 1000,
      }
   );

   const { data: selectedSsProfile } = useQuery(
      useMemo(() => ["ss-profile-weekoff", selectedGuardId], [selectedGuardId]),
      async () => {
         if (!selectedGuardId) return null;
         const response = await getOneSiteSupervisor(selectedGuardId, true);
         if (response?.status === 2) return null;
         return response?.data ?? null;
      },
      {
         enabled: Boolean(selectedGuardId) && isSsSubject,
         refetchOnWindowFocus: false,
         staleTime: 5 * 60 * 1000,
      }
   );

   const guardWeekOffDays = useMemo(() => {
      if (isSsSubject) {
         return sanitizeWeekOffDays(selectedSsProfile?.supervisor?.weekOffDays ?? []);
      }
      const fromList = sanitizeWeekOffDays(selectedGuardData?.guard?.weekOffDays ?? []);
      if (fromList.length) return fromList;
      return sanitizeWeekOffDays(selectedGuardProfile?.guard?.weekOffDays ?? []);
   }, [isSsSubject, selectedGuardData, selectedGuardProfile, selectedSsProfile]);

   const isCompanyLeaveActor = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(loggedInUserType);

   const { data: guardSchedulesData, isSuccess: guardSchedulesLoaded } = useQuery<GuardScheduleWindow[]>(
      useMemo(
         () => [
            "site-assignee-schedules",
            selectedGuardId,
            useScheduleWindows,
            isCompanyLeaveActor,
            assigneeUserType,
         ],
         [selectedGuardId, useScheduleWindows, isCompanyLeaveActor, assigneeUserType]
      ),
      async () => {
         if (!useScheduleWindows || !selectedGuardId) return EMPTY_GUARD_SCHEDULES;
         // Company uses /scheduling-list; site/SS actors use /assigned-schedules (company is not allowed there).
         const response = isCompanyLeaveActor
            ? await schedulingListApi({
                 assigneeId: selectedGuardId,
                 assigneeUserType,
                 isCancel: "1",
                 page: 1,
                 limit: 500,
              })
            : await siteSchedulingList({
                 assigneeId: selectedGuardId,
                 isCancel: "1",
                 page: 1,
                 limit: 500,
              });
         if (response?.status === 2) return EMPTY_GUARD_SCHEDULES;
         return Array.isArray(response?.data) ? response.data : EMPTY_GUARD_SCHEDULES;
      },
      {
         enabled: useScheduleWindows && Boolean(selectedGuardId),
         refetchOnWindowFocus: false,
         staleTime: 5 * 60 * 1000,
      }
   );

   const guardSchedules = guardSchedulesData ?? EMPTY_GUARD_SCHEDULES;

   const siteScheduleFilter = useMemo(() => {
      if (!useScheduleWindows || !guardSchedulesLoaded) return undefined;
      return guardSchedules;
   }, [useScheduleWindows, guardSchedulesLoaded, guardSchedules]);

   const selectedDateYmdList = useMemo(() => {
      if (isEditMode || !fromDate || !toDate || !isValid(fromDate) || !isValid(toDate) || fromDate > toDate) {
         return [];
      }
      return eachDayOfInterval({ start: fromDate, end: toDate })
         .map((date) => formatPickerDateAsYmd(date))
         .filter((date): date is string => Boolean(date));
   }, [isEditMode, fromDate, toDate]);

   const leaveDateRejectInfo = useMemo(
      () =>
         resolveLeaveDateRejectReason(selectedDateYmdList, guardWeekOffDays, companyTimezone, {
            isSiteActor: useScheduleWindows,
            schedules: guardSchedules,
            schedulesLoaded: guardSchedulesLoaded,
         }),
      [
         selectedDateYmdList,
         guardWeekOffDays,
         companyTimezone,
         useScheduleWindows,
         guardSchedules,
         guardSchedulesLoaded,
      ]
   );

   const hasLeaveDateValidationError = useMemo(() => {
      if (isEditMode || !selectedDateYmdList.length) return false;
      if (daysDifference > 0) return false;
      return leaveDateRejectInfo.reason !== "none";
   }, [isEditMode, selectedDateYmdList.length, daysDifference, leaveDateRejectInfo.reason]);

   const leaveDateValidationMessage = useMemo(() => {
      if (!hasLeaveDateValidationError) return "";
      return getLeaveDateRejectMessage(leaveDateRejectInfo, companyTimezone, t);
   }, [hasLeaveDateValidationError, leaveDateRejectInfo, companyTimezone, t]);

   const showCustomDatePicker = useMemo(() => {
      if (status !== "Custom") return false;
      if (isEditMode) return dateRange.length > 0;
      return selectedDateYmdList.length > 0;
   }, [status, isEditMode, dateRange, selectedDateYmdList]);

   /*
   const { data: leaveSettingData, isFetching } = useQuery(
      useMemo(() => ["getLeaveSettingData", selectedGuardId], [selectedGuardId]),
      async () => {
         if (selectedGuardId) {
            const isPermission = true;
            const response = await getLeaveSetting({ guardId: selectedGuardId, isPermission: isPermission });
            if (response?.status == 2) {
               handleApiError(response);
            }
            return response?.data;
         }
         return null;
      },
      {
         enabled: !!selectedGuardId,
         refetchOnWindowFocus: false,
      }
   );
   */

   // Initialize form with edit data
   useEffect(() => {
      if (editData && open && !isInitialized) {
         if (!adminData || typeof adminData !== "object") return;

         const subjectId = resolveLeaveGuardId(editData);
         const leaveTypeId = resolveLeaveTypeId(editData);

         setSelectedGuardId(subjectId);
         setFieldValue("assigneeId", subjectId);
         setFieldValue("companyLeaveTypeId", leaveTypeId);
         setFieldValue("reason", editData.reason || "");

         if (editData.leaveDate && editData.leaveDate.length > 0) {
            const normalizedLeaveDates = normalizeLeaveEntriesToYmd(
               editData.leaveDate,
               companyTimezone
            );

            setLeaveData(normalizedLeaveDates);

            const dateStrings = normalizedLeaveDates
               .map((item) => item.date)
               .filter((date) => Boolean(date))
               .sort();
            setDateRange(dateStrings);
            setFromDate(toCompanyTimezoneLocalDate(dateStrings[0], companyTimezone) ?? undefined);
            setToDate(
               toCompanyTimezoneLocalDate(dateStrings[dateStrings.length - 1], companyTimezone) ?? undefined
            );

            // Determine if it's fullday or custom
            const hasCustomDuration = editData.leaveDate.some((item) => item.durationType !== 3);
            setStatus(hasCustomDuration ? "Custom" : "Fullday");

            // Calculate days difference from editData - FIXED CALCULATION
            const totalDays = normalizedLeaveDates.reduce((total, item) => {
               if (item.durationType === 3) return total + 1; // Full day
               if (item.durationType === 1) return total + 0.5; // First half
               if (item.durationType === 2) return total + 0.5; // Second half
               return total; // Default case
            }, 0);

            setDaysDifference(totalDays);
         }
         setIsInitialized(true);
      } else if (!editData && open) {
         // Reset for new leave application
         setIsInitialized(false);
      }
   }, [editData, open, isInitialized, adminData, companyTimezone]);

   // Generate date range when from and to dates change (apply flow only — dates are fixed in edit mode)
   useEffect(() => {
      if (isEditMode) return;

      if (fromDate && toDate && isValid(fromDate) && isValid(toDate)) {
         if (fromDate <= toDate) {
            const dates = eachDayOfInterval({ start: fromDate, end: toDate });
            const dateStrings = dates
               .map((date) => formatPickerDateAsYmd(date))
               .filter((date): date is string => Boolean(date));

            const { dateRange: workingDates, leaveEntries, totalDays } = buildLeaveEntriesFromDateStrings(
               dateStrings,
               guardWeekOffDays,
               companyTimezone,
               status,
               leaveData,
               siteScheduleFilter
            );

            setDateRange(workingDates);
            setFieldValue("fromDate", formatPickerDateAsYmd(fromDate) ?? "");
            setFieldValue("toDate", formatPickerDateAsYmd(toDate) ?? "");
            setLeaveData(leaveEntries);
            setDaysDifference(totalDays);
         } else {
            // Clear toDate if fromDate > toDate
            setToDate(undefined);
            setFieldValue("toDate", "");
            setDateRange([]);
            setLeaveData([]);
            setDaysDifference(0);
         }
      } else if (fromDate && !toDate) {
         // Only fromDate is set
         setDateRange([]);
         setLeaveData([]);
         setDaysDifference(0);
      } else if (!fromDate && !toDate) {
         // Both dates cleared
         setDateRange([]);
         setLeaveData([]);
         setDaysDifference(0);
      }
   }, [fromDate, toDate, status, guardWeekOffDays, companyTimezone, siteScheduleFilter]);

   // Handle status change between Fullday and Custom
   useEffect(() => {
      if (isEditMode) return;
      if (dateRange.length > 0) {
         const { leaveEntries, totalDays } = buildLeaveEntriesFromDateStrings(
            dateRange,
            guardWeekOffDays,
            companyTimezone,
            status,
            leaveData,
            siteScheduleFilter
         );
         setLeaveData(leaveEntries);
         setDaysDifference(totalDays);
      }
   }, [status, dateRange, guardWeekOffDays, companyTimezone, siteScheduleFilter]);

   const { mutateAsync: applyLeaveApi } = useMutation(
      async (data: ApplyLeavePayload) => {
         return await applyLeave(data);
      },
      {
         onSuccess: (data) => {
            const errorStatus = data?.status;
            if (errorStatus == 2) {
               handleApiError(data?.error, setFieldError);
            } else {
               const message = data?.message;
               toast.success(message);
               handleClose();

               // Check if current route is leave/details
               if (pathname?.includes("/leave/details")) {
                  queryClient.invalidateQueries(["get-leave-details"]);
                  router.push("/leave");
               } else {
                  queryClient.invalidateQueries(["leave-list"]);
                  queryClient.invalidateQueries(["site-leave-list"]);
               }
               queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
               queryClient.invalidateQueries(["todayAttendanceSummary"]);
            }
            setBtnLoading(false);
         },
         onError: (error) => {
            setBtnLoading(false);
         },
      }
   );

   const schema = isEditMode ? editLeaveValidationSchema(t) : applyLeaveValidationSchema(t);

   // Stable across parent re-renders — only rebuild when the leave record or timezone changes.
   const editLeaveId = editData?._id ?? "";
   const formInitialValues = useMemo<ApplyLeaveFormValues>(
      () => {
         const normalizedLeaveDates = editData?.leaveDate
            ? normalizeLeaveEntriesToYmd(editData.leaveDate, companyTimezone)
            : [];
         const sortedDates = normalizedLeaveDates
            .map((entry) => entry.date)
            .filter((date) => Boolean(date))
            .sort();

         return {
         _id: editLeaveId,
         assigneeId:
            resolveLeaveGuardId(editData) ||
            (isSelfLeaveApplicant && adminData?._id ? String(adminData._id) : "") ||
            "",
         companyLeaveTypeId: resolveLeaveTypeId(editData),
         reason: editData?.reason || "",
         leaveDate: normalizedLeaveDates,
         attachments: ((editData as any)?.documents ||
            (editData as any)?.document ||
            []) as LeaveFormAttachment[],
         removeAttachments: [],
         fromDate: sortedDates[0] ?? "",
         toDate: sortedDates[sortedDates.length - 1] ?? "",
         };
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally keyed by editLeaveId / self subject
      [editLeaveId, companyTimezone, isSelfLeaveApplicant, adminData?._id]
   );

   const formik = useFormik<ApplyLeaveFormValues>({
      // Only reinit when formInitialValues identity changes (keyed by editLeaveId).
      enableReinitialize: true,
      initialValues: formInitialValues,
      validateOnBlur: false,
      validate: createZodValidator(schema),
      onSubmit: async (values) => {
         setBtnLoading(true);
         try {
            if (!isEditMode && leaveDateRejectInfo.reason !== "none" && daysDifference <= 0) {
               toast.error(getLeaveDateRejectMessage(leaveDateRejectInfo, companyTimezone, t));
               setBtnLoading(false);
               return;
            }

            const normalizedLeaveData = normalizeLeaveEntriesToYmd(leaveData, companyTimezone);

            let submissionLeaveData = filterWeekOffLeaveEntries(
               normalizedLeaveData,
               guardWeekOffDays,
               companyTimezone
            );

            if (!submissionLeaveData.length) {
               const rejectInfo = resolveLeaveDateRejectReason(
                  selectedDateYmdList,
                  guardWeekOffDays,
                  companyTimezone,
                  {
                     isSiteActor: useScheduleWindows,
                     schedules: guardSchedules,
                     schedulesLoaded: guardSchedulesLoaded,
                  }
               );
               toast.error(getLeaveDateRejectMessage(rejectInfo, companyTimezone, t));
               setBtnLoading(false);
               return;
            }

            if (useScheduleWindows) {
               if (!guardSchedulesLoaded) {
                  toast.error(t("common.loading"));
                  setBtnLoading(false);
                  return;
               }

               submissionLeaveData = filterScheduleLeaveEntries(
                  submissionLeaveData,
                  guardSchedules,
                  companyTimezone
               );

               if (!submissionLeaveData.length) {
                  const rejectInfo = resolveLeaveDateRejectReason(
                     selectedDateYmdList,
                     guardWeekOffDays,
                     companyTimezone,
                     {
                        isSiteActor: true,
                        schedules: guardSchedules,
                        schedulesLoaded: true,
                     }
                  );
                  toast.error(getLeaveDateRejectMessage(rejectInfo, companyTimezone, t));
                  setBtnLoading(false);
                  return;
               }
            }

            if (!submissionLeaveData.length) {
               toast.error(t("leave.no_available_leaves"));
               setBtnLoading(false);
               return;
            }

            if (isEditMode && editData) {
               const serializeLeaveDates = (
                  entries: Array<{ date: string | Date; durationType: number }>
               ) =>
                  [...entries]
                     .map((entry) => {
                        const ymd =
                           typeof entry.date === "string" &&
                           /^\d{4}-\d{2}-\d{2}/.test(entry.date.trim())
                              ? entry.date.trim().slice(0, 10)
                              : normalizeLeaveDateToYmd(entry.date, companyTimezone);
                        return `${ymd}:${Number(entry.durationType)}`;
                     })
                     .filter((item) => !item.startsWith(":"))
                     .sort()
                     .join("|");

               const originalTypeId = String(resolveLeaveTypeId(editData) || "");
               const nextTypeId = String(values.companyLeaveTypeId || "");
               const originalDates = normalizeLeaveEntriesToYmd(
                  editData.leaveDate || [],
                  companyTimezone
               );
               const sameType = originalTypeId === nextTypeId;
               const sameDates =
                  serializeLeaveDates(originalDates) ===
                  serializeLeaveDates(submissionLeaveData);

               if (sameType && sameDates) {
                  toast.error(
                     t("leave.leave_request_data_unchanged") ||
                        "No changes were made to this leave request."
                  );
                  setBtnLoading(false);
                  return;
               }
            }

            const submissionTotalDays = calculateLeaveDaysFromEntries(submissionLeaveData);
            const policyContext = leavePolicyContextRef.current;
            const earliestLeaveDate =
               submissionLeaveData.length > 0
                  ? submissionLeaveData
                       .map((item) => new Date(item.date))
                       .sort((a, b) => a.getTime() - b.getTime())[0]
                  : policyContext.fromDate;

            const selectedBalance = policyContext.snapshotBalances.find(
               (balance) => String(balance.companyLeaveTypeId) === String(values.companyLeaveTypeId)
            );
            const attachmentCount = countLeaveAttachments(values.attachments);

            const enforceSelfOnlyRules = policyContext.isSelfLeaveApplicant && !isEditMode;
            const policyErrors = validateLeavePolicyRulesClient(selectedBalance, {
               totalDays: submissionTotalDays,
               earliestLeaveDate,
               joinDate: policyContext.guardJoinDate,
               attachmentCount,
               t,
               enforceMedicalDocument: enforceSelfOnlyRules,
               enforceAdvanceNotice: enforceSelfOnlyRules,
            });

            if (policyErrors.eligibility) {
               toast.error(policyErrors.eligibility);
               setBtnLoading(false);
               return;
            }
            if (policyErrors.advanceNotice) {
               toast.error(policyErrors.advanceNotice);
               setBtnLoading(false);
               return;
            }
            if (policyErrors.medicalDocument) {
               setFieldError("attachments", policyErrors.medicalDocument);
               toast.error(policyErrors.medicalDocument);
               setBtnLoading(false);
               return;
            }

            let uploadedFileObjects: any = [];

            // Filter new files - strictly ensure file is a File instance
            const newFiles = values.attachments.filter((item: any) => item.file && item.file instanceof File);

            const filesToUpload = newFiles.map((item: any) => item.file);

            if (filesToUpload.length > 0) {
               try {
                  const uploadedFiles = await uploadS3File(filesToUpload, "document");
                  const uploadedFileData = await mapUploadedDocumentsWithThumbnails(
                     filesToUpload,
                     uploadedFiles
                  );
                  uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData];
               } catch (uploadError: any) {
                  toast.error(uploadError.message || t("common.failed_to_upload"));
                  setBtnLoading(false);
                  return;
               }
            }

            const subjectId = values.assigneeId || selectedGuardId || editGuardId;
            const payload: ApplyLeavePayload = {
               ...(editData?._id ? { _id: editData._id } : {}),
               // Self-apply (Guard / Site Supervisor): omit assigneeId — backend uses login user.
               ...(isSelfLeaveApplicant ? {} : { assigneeId: subjectId }),
               companyLeaveTypeId: values.companyLeaveTypeId,
               reason: isEditMode ? (editData?.reason ?? values.reason) : values.reason,
               leaveDate: submissionLeaveData as import("@/actions/leaveAction").LeaveDate[],
               attachments: isEditMode ? [] : [...uploadedFileObjects],
               removeAttachments: isEditMode ? [] : values.removeAttachments,
            };

            await applyLeaveApi(payload);
         } catch (error) {
            setBtnLoading(false);
         }
      },
   });

   useEffect(() => {
      const sourceDocs =
         (editData as any)?.documents || (editData as any)?.document || [];
      if (Array.isArray(sourceDocs) && sourceDocs.length > 0) {
         const formattedImages = sourceDocs.map((doc: any) => {
            const fileUrl = typeof doc === "string" ? doc : doc.fileUrl || doc.path || "";
            const originalPath = fileUrl.startsWith("http") ? fileUrl : `${BASE_URL}/${fileUrl}`;
            const thumbKey = typeof doc === "object" ? doc.thumbnail : null;
            const thumbPath =
               (thumbKey ? `${BASE_URL}/${thumbKey}` : null) ||
               s3PublicUrl(buildS3ThumbnailKey(fileUrl)) ||
               originalPath;
            return {
               path: thumbPath,
               originalPath,
               name: typeof doc === "object" ? doc.name || fileUrl : fileUrl,
               fileUrl,
               thumbnail: thumbKey || "",
               type: typeof doc === "object" ? doc.fileType || doc.type : "",
               _id: typeof doc === "object" ? doc._id : undefined,
            };
         });

         formik.setFieldValue("attachments", formattedImages);
      }
   }, [editData]);

   const handleFileChange = async (files: File[]) => {
      if (files.length === 0) return;
      const selectedFiles = formik.values.attachments || [];
      const allowedTypes = ["application/pdf", "image/jpeg", "image/jpg", "image/png", "image/webp"];
      // File validation logic
      if (files.length + selectedFiles.length > 5) {
         toast.error(t("leave.max_file_limit"));
         return;
      }

      const hasInvalidType = files.some((file) => !allowedTypes.includes(file.type));
      if (hasInvalidType) {
         toast.error(t("leave.invalid_file_type"));
         return;
      }

      // File size check (5 MB = 5 * 1024 * 1024 bytes)
      const maxFileSize = 5 * 1024 * 1024;
      const hasOversizedFile = files.some((file) => file.size > maxFileSize);
      if (hasOversizedFile) {
         toast.error(t("common.file_too_large")); // e.g. "Each file must be less than 5 MB."
         return;
      }

      const uploadedDocs = files.map((file: File) => ({
         file, // include actual File object here for uploading
         name: file.name,
         size: file.size,
         type: file.type,
         path: URL.createObjectURL(file), // only for preview
         thumbnail: null,
      }));

      formik.setFieldValue("attachments", [...(formik.values.attachments || []), ...uploadedDocs]);
   };

   const handleRemoveImage = (removeIndex: number) => {
      const removedItem: any = formik.values.attachments[removeIndex];

      if (removedItem && removedItem._id) {
         // Append the _id of removed image to removeDocument array
         const updatedRemoveDocs = [...(formik.values.removeAttachments || []), removedItem._id];
         formik.setFieldValue("removeAttachments", updatedRemoveDocs);
      }

      // Remove from attachments array
      const updatedDocs = formik.values.attachments.filter((_: any, i: number) => i !== removeIndex);

      formik.setFieldValue("attachments", updatedDocs);
   };

   const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

   // New apply: default Assignee Type from the Leave List tab that was open.
   useEffect(() => {
      if (!open || editData || isSelfLeaveApplicant) return;
      setAssigneeUserType(resolveDefaultAssigneeUserType(defaultAssigneeUserType));
      setSelectedGuardId("");
      setFieldValue("assigneeId", "");
   }, [open, editData, isSelfLeaveApplicant, defaultAssigneeUserType, setFieldValue]);

   const guardJoinDate = useMemo(() => {
      const joinDate = isSsSubject
         ? selectedSsProfile?.supervisor?.joinDate ??
           selectedGuardData?.joinDate ??
           selectedGuardData?.supervisor?.joinDate
         : selectedGuardData?.guard?.joinDate ?? selectedGuardProfile?.guard?.joinDate;
      if (!joinDate) return undefined;
      return toCompanyTimezoneLocalDate(joinDate, companyTimezone) ?? undefined;
   }, [isSsSubject, selectedGuardData, selectedGuardProfile, selectedSsProfile, companyTimezone]);

   const allLeaveTypeOptions = useMemo(() => {
      const editTypeId = isEditMode && editData ? resolveLeaveTypeId(editData) : "";
      const editReservedDays = isEditMode && editData ? editData.totalDays ?? 0 : 0;

      const balancesById = new Map<string, GuardLeaveBalance>();
      for (const balance of snapshotBalances) {
         const typeId = balance.companyLeaveTypeId ? String(balance.companyLeaveTypeId) : "";
         if (!typeId) continue;
         balancesById.set(typeId, balance);
      }

      if (isEditMode && editData) {
         const currentOption = buildEditLeaveTypeOption(editData, snapshotBalances);
         if (currentOption?.companyLeaveTypeId) {
            balancesById.set(String(currentOption.companyLeaveTypeId), currentOption);
         }
      }

      return Array.from(balancesById.values()).map((balance) => {
         const typeId = String(balance.companyLeaveTypeId ?? "");
         const baseRemaining =
            balance.remainingDays ?? Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
         const isCurrentEditType =
            !!editTypeId &&
            (typeId === editTypeId ||
               (!!editData?.leaveCode && balance.leaveCode === editData.leaveCode));
         const effectiveRemaining = isCurrentEditType
            ? baseRemaining + editReservedDays
            : baseRemaining;

         if (
            guardJoinDate &&
            balance.eligibleAfterDays &&
            balance.eligibleAfterDays > 0 &&
            fromDate &&
            !isLeaveTypeEligibleByJoinDate(guardJoinDate, balance.eligibleAfterDays, fromDate)
         ) {
            return {
               balance,
               typeId,
               remaining: baseRemaining,
               selectable: false,
               disableReason: t("leave.not_eligible_for_leave_type", {
                  days: balance.eligibleAfterDays,
               }),
            };
         }

         if (effectiveRemaining <= 0) {
            return {
               balance,
               typeId,
               remaining: baseRemaining,
               selectable: false,
               disableReason: t("leave.not_enough_balance_for_type"),
            };
         }

         if (daysDifference > 0 && daysDifference > effectiveRemaining) {
            return {
               balance,
               typeId,
               remaining: baseRemaining,
               selectable: false,
               disableReason: t("leave.not_enough_balance_for_type"),
            };
         }

         return {
            balance,
            typeId,
            remaining: baseRemaining,
            selectable: true,
            disableReason: undefined as string | undefined,
         };
      });
   }, [
      snapshotBalances,
      daysDifference,
      guardJoinDate,
      fromDate,
      isSelfLeaveApplicant,
      isEditMode,
      editData,
      t,
   ]);

   const selectableLeaveTypeOptions = useMemo(
      () => allLeaveTypeOptions.filter((option) => option.selectable),
      [allLeaveTypeOptions]
   );

   const insufficientLeaveBalanceInfo = useMemo(() => {
      if (isEditMode || daysDifference <= 0 || balancesFetching || !snapshotBalances.length) {
         return null;
      }

      const maxAvailable = snapshotBalances.reduce((max, balance) => {
         const remaining =
            balance.remainingDays ?? Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
         return Math.max(max, remaining);
      }, 0);

      if (maxAvailable <= 0 || daysDifference <= maxAvailable) {
         return null;
      }

      return { requested: daysDifference, available: maxAvailable };
   }, [isEditMode, daysDifference, balancesFetching, snapshotBalances]);

   const hasZeroLeaveBalance = useMemo(() => {
      if (isEditMode || !selectedGuardId || balancesFetching) {
         return false;
      }
      if (leaveBalancesResponse === undefined) {
         return false;
      }

      if (!snapshotBalances.length) {
         return true;
      }

      const maxAvailable = snapshotBalances.reduce((max, balance) => {
         const remaining =
            balance.remainingDays ?? Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
         return Math.max(max, remaining);
      }, 0);

      return maxAvailable <= 0;
   }, [isEditMode, selectedGuardId, balancesFetching, leaveBalancesResponse, snapshotBalances]);

   const selectedLeaveBalance = useMemo(
      () =>
         snapshotBalances.find(
            (balance) => String(balance.companyLeaveTypeId) === String(values.companyLeaveTypeId)
         ),
      [snapshotBalances, values.companyLeaveTypeId]
   );

   const selectedAdvanceNoticeRule = useMemo(() => {
      if (!selectedLeaveBalance?.advanceNoticeRequired) {
         return null;
      }
      const requestedDays =
         leaveData.length > 0 ? calculateLeaveDaysFromEntries(leaveData) : daysDifference;
      if (requestedDays <= 0) {
         return null;
      }
      return resolveAdvanceNoticeRule(selectedLeaveBalance.advanceNoticeDays, requestedDays);
   }, [selectedLeaveBalance, daysDifference, leaveData]);

   leavePolicyContextRef.current = {
      guardJoinDate,
      snapshotBalances,
      leaveData,
      fromDate,
      daysDifference,
      isSelfLeaveApplicant,
   };

   const formatEditRangeLabel = (value: Date | string | undefined): string => {
      if (!value) return "";
      // fromDate/toDate are picker calendar days. Formatting the Date instant shifts the day again.
      const source = value instanceof Date ? formatPickerDateAsYmd(value) : value;
      if (!source) return "";
      const formatted = formatDateInTimezone(source, companyTimezone, "DD-MM-YYYY");
      return formatted === "-" ? "" : formatted;
   };

   const editFromDateLabel = fromDate
      ? formatEditRangeLabel(fromDate)
      : formatEditRangeLabel(editData?.leaveDate?.[0]?.date);
   const editToDateLabel = toDate
      ? formatEditRangeLabel(toDate)
      : formatEditRangeLabel(editData?.leaveDate?.[editData.leaveDate.length - 1]?.date);

   useEffect(() => {
      if (!isEditMode || !open) return;
      // Only seed the leave type once when the field is empty — do not overwrite user changes.
      if (values.companyLeaveTypeId) return;

      const leaveTypeIdFromCode = editData?.leaveCode
         ? String(
              allLeaveTypeOptions.find((option) => option.balance.leaveCode === editData.leaveCode)
                 ?.typeId ??
                 snapshotBalances.find((balance) => balance.leaveCode === editData.leaveCode)
                    ?.companyLeaveTypeId ??
                 ""
           )
         : "";

      const leaveTypeId = leaveTypeIdFromCode || resolveLeaveTypeId(editData);

      if (leaveTypeId) {
         setFieldValue("companyLeaveTypeId", leaveTypeId);
      }
   }, [isEditMode, open, editData, allLeaveTypeOptions, snapshotBalances, values.companyLeaveTypeId, setFieldValue]);

   const handleDurationModeChange = (nextStatus: "Fullday" | "Custom") => {
      setStatus(nextStatus);
      if (!leaveData.length) return;

      const workingLeaveData = filterWeekOffLeaveEntries(leaveData, guardWeekOffDays, companyTimezone);
      const scheduleFilteredLeaveData = useScheduleWindows
         ? filterScheduleLeaveEntries(workingLeaveData, guardSchedules, companyTimezone)
         : workingLeaveData;
      if (!scheduleFilteredLeaveData.length) return;

      if (nextStatus === "Fullday") {
         const fullDayLeaveData = scheduleFilteredLeaveData.map((entry) => ({
            ...entry,
            durationType: 3,
         }));
         setLeaveData(fullDayLeaveData);
         setDaysDifference(fullDayLeaveData.length);
         return;
      }

      setDaysDifference(calculateLeaveDaysFromEntries(scheduleFilteredLeaveData));
   };

   useEffect(() => {
      if (isEditMode) return;
      if (!editData?.leaveCode || values.companyLeaveTypeId || !snapshotBalances.length) return;
      const match = snapshotBalances.find((b) => b.leaveCode === editData.leaveCode);
      if (match?.companyLeaveTypeId) {
         setFieldValue("companyLeaveTypeId", String(match.companyLeaveTypeId));
      }
   }, [editData, snapshotBalances, values.companyLeaveTypeId, setFieldValue, isEditMode]);

   useEffect(() => {
      const currentLeaveTypeId = values.companyLeaveTypeId;
      if (!currentLeaveTypeId) return;

      const selectedOption = allLeaveTypeOptions.find(
         (option) => option.typeId === String(currentLeaveTypeId)
      );
      if (!selectedOption) return;

      if (!selectedOption.selectable) {
         setFieldValue("companyLeaveTypeId", "");
         setFieldTouched("companyLeaveTypeId", false);
         setFieldError("companyLeaveTypeId", undefined);
      }
   }, [
      allLeaveTypeOptions,
      values.companyLeaveTypeId,
      setFieldValue,
      setFieldTouched,
      setFieldError,
   ]);

   const handleClose = () => {
      close();
      resetForm();
      setBtnLoading(false);
      setFromDate(undefined);
      setToDate(undefined);
      setDateRange([]);
      setLeaveData([]);
      setDaysDifference(0);
      setStatus("Fullday");
      setIsInitialized(false);
      setAssigneeUserType(
         loggedInUserType === UserType.SITE_SUPERVISOR ? UserType.SITE_SUPERVISOR : UserType.GUARD
      );
      if (isSelfLeaveApplicant && adminData?._id) {
         setSelectedGuardId(adminData._id);
      } else {
         setSelectedGuardId("");
      }
   };

   // Keep form assigneeId in sync for self-apply (hidden field; omitted from API payload).
   useEffect(() => {
      if (!isSelfLeaveApplicant || !adminData?._id || isEditMode) return;
      setFieldValue("assigneeId", adminData._id);
   }, [isSelfLeaveApplicant, adminData?._id, isEditMode, setFieldValue, open]);

   const resetLeaveDatesForSubjectChange = () => {
      setFromDate(undefined);
      setToDate(undefined);
      setFieldValue("fromDate", "");
      setFieldValue("toDate", "");
      setDateRange([]);
      setLeaveData([]);
      setDaysDifference(0);
      setFieldValue("companyLeaveTypeId", "");
   };

   const handleAssigneeTypeChange = (value: string) => {
      const nextType = Number(value) || UserType.GUARD;
      setAssigneeUserType(nextType);
      setFieldValue("assigneeId", "");
      setSelectedGuardId("");
      resetLeaveDatesForSubjectChange();
   };

   const handlePersonChange = (value: string) => {
      setFieldValue("assigneeId", value);
      setSelectedGuardId(value);
      resetLeaveDatesForSubjectChange();
   };

   const leaveDateWindowMin = useMemo(() => {
      const today = getTimezoneTodayLocalDate(companyTimezone);
      const windowStart = new Date(today);
      if (isAdminLeaveActor) {
         windowStart.setMonth(windowStart.getMonth() - 1);
      } else {
         windowStart.setDate(windowStart.getDate() - 5);
      }
      return windowStart;
   }, [open, companyTimezone, isAdminLeaveActor]);

   const leaveDateWindowMax = useMemo(() => {
      const today = getTimezoneTodayLocalDate(companyTimezone);
      const windowEnd = new Date(today);
      windowEnd.setMonth(windowEnd.getMonth() + 3);
      return windowEnd;
   }, [open, companyTimezone]);

   // Respect guard join date while enforcing company date window.
   const leaveFromMinDate = useMemo(() => {
      if (!guardJoinDate) return leaveDateWindowMin;
      return guardJoinDate > leaveDateWindowMin ? guardJoinDate : leaveDateWindowMin;
   }, [guardJoinDate, leaveDateWindowMin]);

   // Handle fromDate change with validation
   const handleFromDateChange = (value: Date | undefined) => {
      const normalized = value ? toCompanyTimezoneLocalDate(value, companyTimezone) ?? undefined : undefined;
      if (normalized) {
         if (normalized < leaveFromMinDate) {
            return;
         }
         if (normalized > leaveDateWindowMax) {
            return;
         }
      }

      setFromDate(normalized);

      if (normalized && toDate && normalized > toDate) {
         setToDate(undefined);
         setFieldValue("toDate", "");
      }

      setFieldValue("fromDate", normalized ? formatPickerDateAsYmd(normalized) ?? "" : "");
      setFieldTouched("fromDate", true);
   };

   const handleToDateChange = (value: Date | undefined) => {
      const normalized = value ? toCompanyTimezoneLocalDate(value, companyTimezone) ?? undefined : undefined;
      if (normalized) {
         const minToDate = fromDate && fromDate > leaveFromMinDate ? fromDate : leaveFromMinDate;
         if (normalized < minToDate) {
            return;
         }
         if (normalized > leaveDateWindowMax) {
            return;
         }
      }

      setToDate(normalized);
      setFieldValue("toDate", normalized ? formatPickerDateAsYmd(normalized) ?? "" : "");
      setFieldTouched("toDate", true);
   };

   useHeadlessDialogEscapeClose(open, handleClose);

   return (
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               close();
            }
         }}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>
                  {editData ? t("leave.edit_leave") : t("leave.apply_leave")}
               </DialogTitle>
            </DialogHeader>
            <div>
               <FormikProvider value={formik}>
                  <form onSubmit={handleSubmit}>
                     <div className="p-4 max-h-[500px] overflow-y-auto overflow-x-visible">
                        {showPersonPicker && (
                        <div className="mb-3 space-y-3">
                           <div>
                              <label htmlFor="assigneeUserType" className="block text-sm font-medium mb-2">
                                 {t("scheduling.assignee_type")}
                                 <span className="text-red-600">*</span>
                              </label>
                              {isEditMode ? (
                                 <div className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm">
                                    {assigneeUserType === UserType.SITE_SUPERVISOR
                                       ? t("scheduling.assignee_site_supervisor")
                                       : t("scheduling.assignee_guard")}
                                 </div>
                              ) : (
                                 <Select
                                    value={String(assigneeUserType || UserType.GUARD)}
                                    onValueChange={handleAssigneeTypeChange}
                                 >
                                    <SelectTrigger className="input-class h-10 text-sm">
                                       <SelectValue placeholder={t("scheduling.select_assignee_type")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                       <SelectGroup>
                                          <SelectItem value={String(UserType.GUARD)}>
                                             {t("scheduling.assignee_guard")}
                                          </SelectItem>
                                          <SelectItem value={String(UserType.SITE_SUPERVISOR)}>
                                             {t("scheduling.assignee_site_supervisor")}
                                          </SelectItem>
                                       </SelectGroup>
                                    </SelectContent>
                                 </Select>
                              )}
                           </div>
                           <div>
                              <label htmlFor="assigneeId" className="block text-sm font-medium mb-2">
                                 {isSsSubject
                                    ? t("scheduling.site_supervisor")
                                    : t("scheduling.guard")}
                                 <span className="text-red-600">*</span>
                              </label>
                              {isEditMode ? (
                                 <div className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm">
                                    {editGuardName ||
                                       (isSsSubject
                                          ? t("scheduling.select_site_supervisor")
                                          : t("scheduling.select_guard"))}
                                 </div>
                              ) : (
                                 <Select
                                    value={getFieldProps("assigneeId").value || ""}
                                    onValueChange={handlePersonChange}
                                    disabled={personListFetching}
                                 >
                                    <SelectTrigger className="input-class h-10 text-sm">
                                       <SelectValue
                                          placeholder={
                                             isSsSubject
                                                ? t("scheduling.select_site_supervisor")
                                                : t("scheduling.select_guard")
                                          }
                                       />
                                    </SelectTrigger>
                                    <SelectContent
                                       showSearch={true}
                                       searchPlaceholder={
                                          isSsSubject
                                             ? t("scheduling.search_site_supervisor")
                                             : t("guard_module.search_employee") || "Search employee..."
                                       }
                                    >
                                       <SelectGroup>
                                          {personOptions.map((person: { _id: string; name?: string; email?: string }) => (
                                             <SelectItem key={person._id} value={person._id}>
                                                <EmployeeSelectOption name={person.name} email={person.email} />
                                             </SelectItem>
                                          ))}
                                       </SelectGroup>
                                    </SelectContent>
                                 </Select>
                              )}
                              <ErrorMessage name="assigneeId" component="p" className="text-red-600 text-sm mt-1" />
                           </div>
                        </div>
                        )}
                        {isSelfLeaveApplicant && !isEditMode && (
                           <div className="mb-3">
                              <label className="block text-sm font-medium mb-2">
                                 {loggedInUserType === UserType.SITE_SUPERVISOR
                                    ? t("scheduling.site_supervisor")
                                    : t("scheduling.guard")}
                              </label>
                              <div className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm">
                                 {adminData?.name || "-"}
                              </div>
                           </div>
                        )}
                        {isEditMode && isSelfLeaveApplicant && (
                           <div className="mb-3">
                              <label className="block text-sm font-medium mb-2">
                                 {loggedInUserType === UserType.SITE_SUPERVISOR
                                    ? t("scheduling.site_supervisor")
                                    : t("scheduling.guard")}
                              </label>
                              <div className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm">
                                 {editGuardName || adminData?.name || "-"}
                              </div>
                           </div>
                        )}

                        {isEditMode ? (
                           <div className="w-full flex items-start justify-between gap-2.5 sm:gap-4 border border-input rounded-lg p-3 mb-2.5">
                              <div className="flex-1">
                                 <label className="text-sm text-gray-500 mb-1 block">{t("leave.from")}</label>
                                 <p className="text-sm font-medium">{editFromDateLabel}</p>
                              </div>
                              <div className="mt-6 flex-shrink-0">
                                 <p className="bg-[#EAECF0] dark:bg-primary/60 text-xs py-1 px-1.5 rounded-md inline-block">
                                    {daysDifference} {t("leave.days")}
                                 </p>
                              </div>
                              <div className="flex-1 text-right">
                                 <label className="text-sm text-gray-500 mb-1 block">{t("leave.to")}</label>
                                 <p className="text-sm font-medium">{editToDateLabel}</p>
                              </div>
                           </div>
                        ) : (
                        <div className="w-full flex flex-col gap-2 border border-input rounded-lg p-2 mb-2.5 relative z-50">
                           <div className="w-full flex items-start justify-between gap-2.5 sm:gap-4">
                           <div className="flex items-start flex-col relative flex-1">
                              <label className="text-sm text-gray-500 mb-2">
                                 {t("leave.from")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <AdvanceDatePicker
                                 // date={fromDate ? moment(fromDate).format("DD-MM-YYYY") : ""}
                                 date={fromDate || undefined}
                                 onDateChange={handleFromDateChange}
                                 placeholder={t("leave.select_date")}
                                 minDate={leaveFromMinDate}
                                 maxDate={leaveDateWindowMax}
                                 today={todayInCompanyTz}
                                 disabled={!selectedGuardId}
                              />
                              <ErrorMessage name="fromDate" component="p" className="text-red-600 text-xs mt-1" />
                           </div>
                           <div className="mt-7 flex-shrink-0">
                              <p className="bg-[#EAECF0] dark:bg-primary/60 text-xs py-1 px-1.5 rounded-md inline-block">
                                 {daysDifference} {t("leave.days")}
                              </p>
                           </div>
                           <div className="flex items-start flex-col relative flex-1">
                              <label className="text-sm text-gray-500 mb-2">
                                 {t("leave.to")}
                                 <span className="text-red-600">*</span>
                              </label>
                              <AdvanceDatePicker
                                 // date={toDate ? moment(toDate).format("DD-MM-YYYY") : ""}
                                 date={toDate || undefined}
                                 onDateChange={handleToDateChange}
                                 placeholder={t("leave.select_date")}
                                 minDate={
                                    fromDate && fromDate > leaveFromMinDate ? fromDate : leaveFromMinDate
                                 }
                                 maxDate={leaveDateWindowMax}
                                 today={todayInCompanyTz}
                                 disabled={!selectedGuardId}
                              />
                              <ErrorMessage name="toDate" component="p" className="text-red-600 text-xs mt-1" />
                           </div>
                           </div>
                           {hasLeaveDateValidationError && (
                              <p className="text-red-600 text-xs">{leaveDateValidationMessage}</p>
                           )}
                        </div>
                        )}

                        <div className="mb-3">
                           <label htmlFor="companyLeaveTypeId" className="block text-sm font-medium mb-2">
                              {t("leave.leave_type_title")}
                              <span className="text-red-600">*</span>
                           </label>
                           {!!selectedGuardId &&
                           (balancesFetching || leaveBalancesResponse === undefined) ? (
                              <div className="flex h-10 w-full items-center gap-2 rounded-md border border-input bg-muted/30 px-3 text-sm text-muted-foreground">
                                 <Loader className="h-4 w-4 shrink-0 animate-spin" />
                                 <span>{t("common.loading")}</span>
                              </div>
                           ) : (
                           <Select
                              key={`leave-type-${values.companyLeaveTypeId || "empty"}-${allLeaveTypeOptions.length}`}
                              value={values.companyLeaveTypeId || undefined}
                              onValueChange={(value) => {
                                 void setFieldValue("companyLeaveTypeId", value, true);
                                 setFieldError("companyLeaveTypeId", undefined);
                                 setFieldTouched("companyLeaveTypeId", true, false);
                              }}
                              disabled={
                                 !selectedGuardId ||
                                 balancesFetching ||
                                 allLeaveTypeOptions.length === 0
                              }
                           >
                              <SelectTrigger className="input-class h-10 text-sm">
                                 <SelectValue
                                    placeholder={
                                       balancesFetching
                                          ? t("common.loading")
                                          : allLeaveTypeOptions.length === 0
                                            ? t("leave.zero_leave_balance")
                                            : t("leave.select_leave_type")
                                    }
                                 />
                              </SelectTrigger>
                              <SelectContent className="z-[200] min-w-[var(--radix-select-trigger-width)]">
                                 {allLeaveTypeOptions.map((option) => {
                                    if (!option.typeId) return null;
                                    const label = `${option.balance.leaveName} (${option.balance.leaveCode})`;
                                    const statusLabel = option.selectable
                                       ? t("leave.days_available", { count: option.remaining })
                                       : option.remaining > 0
                                         ? t("leave.days_available", { count: option.remaining })
                                         : t("leave.not_available");

                                    return (
                                       <SelectItem
                                          key={option.typeId}
                                          value={option.typeId}
                                          disabled={!option.selectable}
                                          textValue={label}
                                          className="items-start py-2.5 data-[disabled]:opacity-100 data-[disabled]:cursor-not-allowed"
                                       >
                                          <div className="flex w-full min-w-0 items-start gap-2.5">
                                             {option.selectable ? (
                                                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                                             ) : (
                                                <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                             )}
                                             <div className="min-w-0 flex-1">
                                                <div className="flex w-full min-w-0 items-start justify-between gap-3">
                                                   <p
                                                      className={`truncate text-sm font-medium leading-5 ${
                                                         option.selectable
                                                            ? "text-foreground"
                                                            : "text-muted-foreground"
                                                      }`}
                                                   >
                                                      {label}
                                                   </p>
                                                   <span className="shrink-0 text-xs leading-5 text-muted-foreground">
                                                      {statusLabel}
                                                   </span>
                                                </div>
                                                {!option.selectable && option.disableReason && (
                                                   <p className="mt-0.5 text-xs leading-4 text-muted-foreground">
                                                      {option.disableReason}
                                                   </p>
                                                )}
                                             </div>
                                          </div>
                                       </SelectItem>
                                    );
                                 })}
                              </SelectContent>
                           </Select>
                           )}

                           {!hasZeroLeaveBalance &&
                              !insufficientLeaveBalanceInfo &&
                              !values.companyLeaveTypeId &&
                              selectableLeaveTypeOptions.length > 0 && (
                              <ErrorMessage name="companyLeaveTypeId" component="p" className="text-red-600 text-sm mt-1" />
                           )}
                           {hasZeroLeaveBalance && (
                              <p className="text-red-600 text-sm mt-1">{t("leave.zero_leave_balance")}</p>
                           )}
                           {!hasZeroLeaveBalance && insufficientLeaveBalanceInfo && (
                              <p className="text-red-600 text-sm mt-1">
                                 {t("leave.insufficient_balance_for_request", {
                                    requested: insufficientLeaveBalanceInfo.requested,
                                    available: insufficientLeaveBalanceInfo.available,
                                 })}
                              </p>
                           )}
                           {!hasZeroLeaveBalance &&
                              !insufficientLeaveBalanceInfo &&
                              selectableLeaveTypeOptions.length === 0 &&
                              allLeaveTypeOptions.length > 0 &&
                              daysDifference > 0 && (
                              <p className="text-red-600 text-sm mt-1">
                                 {t("leave.not_enough_balance_for_type")}
                              </p>
                           )}
                           {isSelfLeaveApplicant && selectedLeaveBalance?.medicalDocumentRequired && (
                              <p className="text-amber-600 dark:text-amber-400 text-xs mt-1">
                                 {t("leave.document_required_hint")}
                              </p>
                           )}
                           {isSelfLeaveApplicant && selectedAdvanceNoticeRule && (
                              <p className="text-muted-foreground text-xs mt-1">
                                 {t("leave.advance_notice_rules_hint", {
                                    leaveDays: selectedAdvanceNoticeRule.leaveDays,
                                    applyBeforeDays: selectedAdvanceNoticeRule.applyBeforeDays,
                                 })}
                              </p>
                           )}
                        </div>

                        <div className="mb-2.5">
                           <div className="inline-flex h-10 items-center justify-center rounded-md bg-secondary/10 dark:bg-primary/20 p-1">
                              <button
                                 type="button"
                                 className={`inline-flex items-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-all shadow-none ${
                                    status === "Fullday"
                                       ? "bg-primary/90 dark:bg-primary text-white shadow-sm"
                                       : "bg-card dark:bg-card text-gray-400 hover:bg-primary/20 hover:text-primary dark:hover:text-white"
                                 }`}
                                 onClick={() => handleDurationModeChange("Fullday")}
                              >
                                 {t("leave.full_days")}
                              </button>
                              <button
                                 type="button"
                                 className={`inline-flex items-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-all shadow-none ${
                                    status === "Custom"
                                       ? "bg-primary/90 dark:bg-primary text-white shadow-sm"
                                       : "bg-card dark:bg-card text-gray-400 hover:bg-primary/20 hover:text-primary dark:hover:text-white"
                                 }`}
                                 onClick={() => handleDurationModeChange("Custom")}
                              >
                                 {t("leave.custom")}
                              </button>
                           </div>
                           <div className="mt-1.5">
                              {showCustomDatePicker && (
                                 <DateItem
                                    dates={dateRange}
                                    allDatesInRange={isEditMode ? dateRange : selectedDateYmdList}
                                    weekOffDays={guardWeekOffDays}
                                    timezone={companyTimezone}
                                    schedules={isEditMode ? undefined : siteScheduleFilter}
                                    setLeaveData={setLeaveData}
                                    setDaysDifference={setDaysDifference}
                                    editData={editData?.leaveDate || null}
                                    isEditMode={isEditMode}
                                 />
                              )}
                              <div className="flex items-center gap-1 pt-1.5">
                                 <span>
                                    <Timer className="h-5 w-5 text-gray-500" />
                                 </span>
                                 <p className="text-sm text-gray-500">
                                    {t("leave.requesting_days", { count: daysDifference })}
                                 </p>
                              </div>
                           </div>
                        </div>

                        {!isEditMode && (
                        <div className="mb-3">
                           <label htmlFor="reason" className="block text-sm font-medium mb-2">
                              {t("leave.reason")}
                              <span className="text-red-600">*</span>
                           </label>
                           <Textarea
                              id="reason"
                              placeholder={t("leave.enter_reasons")}
                              rows={4}
                              {...getFieldProps("reason")}
                           />
                           <ErrorMessage name="reason" component="p" className="text-red-600 text-sm mt-1" />
                        </div>
                        )}

                        {!isEditMode && (
                        <div className="mt-4">
                           <label className="block text-sm mb-2">
                              {t("leave.upload_file")}
                              {isSelfLeaveApplicant && selectedLeaveBalance?.medicalDocumentRequired && (
                                 <span className="text-red-600">*</span>
                              )}
                           </label>
                           <FileUploader
                              onChange={handleFileChange}
                              multiple
                              maxFiles={5}
                              accept={{
                                 "image/png": [".png"],
                                 "image/jpeg": [".jpg", ".jpeg"],
                                 "image/webp": [".webp"],
                                 "application/pdf": [".pdf"],
                              }}
                              className="my-custom-class"
                              selectedFiles={values.attachments
                                 .filter((file: any) => file?.file instanceof File)
                                 .map((doc: any) => doc.file)}
                              selectFileText={t("common.select_image")}
                              selectedFilesText={t("common.image_selected")}
                              fileTypeText={t("common.support_img_pdf_file_types")}
                           />

                           <div className="flex flex-wrap mt-3 gap-2">
                              {formik.values.attachments.map((file: any, index: number) => {
                                 const originalUrl =
                                    file.originalPath ||
                                    (file.fileUrl ? `${BASE_URL}/${file.fileUrl}` : "") ||
                                    file.path;
                                 const thumbUrl =
                                    file.file instanceof File
                                       ? file.path
                                       : (file.thumbnail ? `${BASE_URL}/${file.thumbnail}` : null) ||
                                         (file.fileUrl
                                            ? s3PublicUrl(buildS3ThumbnailKey(file.fileUrl))
                                            : null) ||
                                         file.path ||
                                         originalUrl;
                                 const showImage = isImage(file.name) || isImage(file.fileUrl || "");
                                 return (
                                 <div
                                    key={index}
                                    className="relative w-24 h-24 border rounded-lg bg-gray-50 dark:bg-gray-800"
                                 >
                                    {showImage ? (
                                       <Image
                                          src={thumbUrl || "/placeholder.svg"}
                                          alt={`preview-${index}`}
                                          className="object-cover w-full h-full rounded-lg"
                                          fill
                                          sizes="96px"
                                          unoptimized
                                          onError={(e) => {
                                             if (originalUrl && e.currentTarget.src !== originalUrl) {
                                                e.currentTarget.src = originalUrl;
                                             }
                                          }}
                                       />
                                    ) : (
                                       <div className="flex flex-col items-center justify-center h-full p-2">
                                          <IconPdf className="w-100" />
                                       </div>
                                    )}

                                    <button
                                       type="button"
                                       onClick={() => handleRemoveImage(index)}
                                       className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors"
                                    >
                                       <X className="w-3 h-3" />
                                    </button>
                                 </div>
                                 );
                              })}
                           </div>
                           <ErrorMessage name="attachments" component="p" className="text-red-600 text-sm mt-1" />
                        </div>
                        )}
                     </div>

                     {/* Action Buttons */}
                     <DialogFooter className="pb-2">
                        <Button size={"sm"} variant="outline" type="button" onClick={handleClose}>
                           {t("leave.cancel")}
                        </Button>
                        <Button type="submit" size={"sm"} disabled={btnLoading || hasLeaveDateValidationError}>
                           {btnLoading ? (
                              <Loader className="w-4 h-4 animate-spin" />
                           ) : editData ? (
                              t("common.update")
                           ) : (
                              t("common.submit")
                           )}
                        </Button>
                     </DialogFooter>
                  </form>
               </FormikProvider>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default ApplyLeaveModal;
