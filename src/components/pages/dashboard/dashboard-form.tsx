"use client";
import ProjectInfoCard from "@/components/common/dashboard/ProjectInfoCard";
import { ContentLayout } from "@/components/layout/contentLayout";
import { Building2, Users, MapPin, UserRound, Clock, UserX, Timer, CalendarOff, ClipboardCheck, CalendarClock, PenLine, AlertTriangle, UserPen, MessageSquareWarning, Headset, UserCheck, Banknote, Camera } from "lucide-react";
import { useQuery } from "react-query";
import { useMemo, useState } from "react";
import { dashboardCards, packageRevenue, todayAttendanceSummary } from "@/actions/authAction";
import CompanyTable from "@/components/common/dashboard/companyTable";
import SiteTable from "@/components/common/dashboard/siteTable";
import { AreaChartCompo } from "@/components/common/chat/AreaChartCompo";
import moment from "moment";
import { AttendanceApprovalStatus, DailyAttendanceStatus, LeaveStatus, ManualEntryRequestStatus, ProfileUpdateStatus, UserType } from "@/actions/clientCommon";
import { ComplainReviewStatus } from "@/actions/complainTypes";
import { cn } from "@/lib/utils";
import { useParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import permissionProvider from "@/context/PermissionProvider";
import GuardTable from "@/components/common/dashboard/guardTable";
import WorkforceAvailabilitySection from "@/components/common/dashboard/WorkforceAvailabilitySection";
import { formatLocalizedNumber } from "@/utils/numeralUtils";

import DashboardSosAlerts from "@/components/common/dashboard/DashboardSosAlerts";

type DashboardModuleVisibility = {
  sites: boolean;
  employees: boolean;
  attendance: boolean;
  attendanceApproval: boolean;
  leave: boolean;
  manualEntry: boolean;
  profileRequest: boolean;
  complain: boolean;
  supportTicketManaged: boolean;
  penalty: boolean;
  missedSelfie: boolean;
};

type TodayAttendanceCardsProps = {
  t: (key: string) => string;
  lng: string;
  variant: "company" | "site";
  visibility: DashboardModuleVisibility;
  attendanceCountData?: {
    onTime?: number;
    onDuty?: number;
    notIn?: number;
    late?: number;
    onLeave?: number;
    onTimeSiteSupervisors?: number;
    notInSiteSupervisors?: number;
    lateSiteSupervisors?: number;
    onLeaveSiteSupervisors?: number;
    pendingApprovals?: number;
    pendingApprovalsSiteSupervisors?: number;
    pendingLeaveRequests?: number;
    pendingLeaveRequestsSiteSupervisors?: number;
    pendingManualEntries?: number;
    pendingManualEntriesSiteSupervisors?: number;
    pendingProfileRequests?: number;
    pendingEmployeeComplaints?: number;
    pendingSiteComplaints?: number;
    pendingSiteManagementComplaints?: number;
    pendingSiteSupervisorComplaints?: number;
    pendingEmployeeSupportTickets?: number;
    pendingSiteSupportTickets?: number;
    pendingSiteManagementSupportTickets?: number;
    pendingSiteSupervisorSupportTickets?: number;
    pendingPenalties?: number;
    pendingPenaltiesSiteSupervisors?: number;
    pendingMissedSelfieActions?: number;
  };
};

const TodayAttendanceCards = ({
  t,
  lng,
  variant,
  visibility,
  attendanceCountData,
}: TodayAttendanceCardsProps) => {
  const params = useParams() as { lng: string; webUser: string };
  const router = useRouter();

  const openInSamePage = (path: string) => {
    router.push(`/${params.lng}/${params.webUser}${path}`);
  };

  const redirectIfCount = (count: number | undefined, path: string) =>
    (count ?? 0) > 0 ? () => openInSamePage(path) : undefined;

  const showTodayStats = visibility.attendance;
  const showPendingApprovals = visibility.attendanceApproval;
  const showPendingLeave = visibility.leave;
  const showPendingManualEntry = variant === "company" && visibility.manualEntry;
  const showPendingProfile = visibility.profileRequest;
  const showPendingEmployeeComplaints = visibility.complain;
  const showPendingSiteComplaints = variant === "company" && visibility.complain;
  const showPendingEmployeeTickets = visibility.supportTicketManaged;
  const showPendingSiteTickets = variant === "company" && visibility.supportTicketManaged;
  const showPendingPenalties = variant === "company" && visibility.penalty;
  const showPendingMissedSelfie = variant === "company" && visibility.missedSelfie;

  const showPendingSection =
    showPendingApprovals ||
    showPendingLeave ||
    showPendingManualEntry ||
    showPendingProfile ||
    showPendingEmployeeComplaints ||
    showPendingSiteComplaints ||
    showPendingEmployeeTickets ||
    showPendingSiteTickets ||
    showPendingPenalties ||
    showPendingMissedSelfie;

  if (!showTodayStats && !showPendingSection) {
    return null;
  }

  return (
    <div className="col-span-full">
      {showTodayStats ? (
        <>
          <p className="text-sm font-medium text-muted-foreground mb-3">{t("dashboard.today")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6">
            <ProjectInfoCard
              className={"!border-s-green-500"}
              countClassName={"text-green-600"}
              iconClassName={"bg-green-100 text-green-600"}
              icon={<Clock size={28} />}
              title={t("dashboard.on_time_guards")}
              count={formatLocalizedNumber(attendanceCountData?.onTime ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.onTime,
                "/attendance?checkInTiming=onTime&today=1&workforce=employee"
              )}
            />
            <ProjectInfoCard
              className={"!border-s-orange-500"}
              countClassName={"text-orange-600"}
              iconClassName={"bg-orange-100 text-orange-600"}
              icon={<Timer size={28} />}
              title={t("dashboard.late_checkins")}
              count={formatLocalizedNumber(attendanceCountData?.late ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.late,
                "/attendance?checkInTiming=late&today=1&workforce=employee"
              )}
            />
            <ProjectInfoCard
              className={"!border-s-red-500"}
              countClassName={"text-red-600"}
              iconClassName={"bg-red-100 text-red-600"}
              icon={<UserX size={28} />}
              title={t("dashboard.absent_guards")}
              count={formatLocalizedNumber(attendanceCountData?.notIn ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.notIn,
                `/attendance?status=${DailyAttendanceStatus.ABSENT}&today=1&workforce=employee`
              )}
            />
            <ProjectInfoCard
              className={"!border-s-blue-500"}
              countClassName={"text-blue-600"}
              iconClassName={"bg-blue-100 text-blue-600"}
              icon={<CalendarOff size={28} />}
              title={t("dashboard.leave_guards")}
              count={formatLocalizedNumber(attendanceCountData?.onLeave ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.onLeave,
                `/attendance?status=${DailyAttendanceStatus.LEAVE}&today=1&workforce=employee`
              )}
            />
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6">
            <ProjectInfoCard
              className={"!border-s-green-500"}
              countClassName={"text-green-600"}
              iconClassName={"bg-green-100 text-green-600"}
              icon={<Clock size={28} />}
              title={t("dashboard.on_time_site_supervisors")}
              count={formatLocalizedNumber(attendanceCountData?.onTimeSiteSupervisors ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.onTimeSiteSupervisors,
                "/attendance?checkInTiming=onTime&today=1&workforce=siteSupervisor"
              )}
            />
            <ProjectInfoCard
              className={"!border-s-orange-500"}
              countClassName={"text-orange-600"}
              iconClassName={"bg-orange-100 text-orange-600"}
              icon={<Timer size={28} />}
              title={t("dashboard.late_checkins_site_supervisors")}
              count={formatLocalizedNumber(attendanceCountData?.lateSiteSupervisors ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.lateSiteSupervisors,
                "/attendance?checkInTiming=late&today=1&workforce=siteSupervisor"
              )}
            />
            <ProjectInfoCard
              className={"!border-s-red-500"}
              countClassName={"text-red-600"}
              iconClassName={"bg-red-100 text-red-600"}
              icon={<UserX size={28} />}
              title={t("dashboard.absent_site_supervisors")}
              count={formatLocalizedNumber(attendanceCountData?.notInSiteSupervisors ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.notInSiteSupervisors,
                `/attendance?status=${DailyAttendanceStatus.ABSENT}&today=1&workforce=siteSupervisor`
              )}
            />
            <ProjectInfoCard
              className={"!border-s-blue-500"}
              countClassName={"text-blue-600"}
              iconClassName={"bg-blue-100 text-blue-600"}
              icon={<CalendarOff size={28} />}
              title={t("dashboard.leave_site_supervisors")}
              count={formatLocalizedNumber(attendanceCountData?.onLeaveSiteSupervisors ?? 0, lng)}
              badgeVariant={"lightPrimary"}
              onClick={redirectIfCount(
                attendanceCountData?.onLeaveSiteSupervisors,
                `/attendance?status=${DailyAttendanceStatus.LEAVE}&today=1&workforce=siteSupervisor`
              )}
            />
          </div>
        </>
      ) : null}
      {showPendingSection ? (
        <>
          <p className={`text-sm font-medium text-muted-foreground mb-3 ${showTodayStats ? "mt-6" : ""}`}>
            {t("dashboard.pending_requests")}
          </p>
          {(showPendingApprovals ||
            showPendingLeave ||
            showPendingManualEntry ||
            showPendingPenalties) && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6">
                {showPendingApprovals ? (
                  <ProjectInfoCard
                    className={"!border-s-amber-500"}
                    countClassName={"text-amber-600"}
                    iconClassName={"bg-amber-100 text-amber-600"}
                    icon={<ClipboardCheck size={28} />}
                    title={t("dashboard.pending_attendance_approvals")}
                    count={formatLocalizedNumber(attendanceCountData?.pendingApprovals ?? 0, lng)}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingApprovals,
                      variant === "site"
                        ? `/attendance-approval?siteStatus=${AttendanceApprovalStatus.PENDING}&companyStatus=${AttendanceApprovalStatus.PENDING}&workforce=employee`
                        : `/attendance-approval?companyStatus=${AttendanceApprovalStatus.PENDING}&workforce=employee`
                    )}
                  />
                ) : null}
                {showPendingLeave ? (
                  <ProjectInfoCard
                    className={"!border-s-purple-500"}
                    countClassName={"text-purple-600"}
                    iconClassName={"bg-purple-100 text-purple-600"}
                    icon={<CalendarClock size={28} />}
                    title={t("dashboard.pending_leave_requests")}
                    count={formatLocalizedNumber(attendanceCountData?.pendingLeaveRequests ?? 0, lng)}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingLeaveRequests,
                      variant === "site"
                        ? `/leave?siteStatus=${LeaveStatus.PENDING}&companyStatus=${LeaveStatus.PENDING}&workforce=employee`
                        : `/leave?companyStatus=${LeaveStatus.PENDING}&workforce=employee`
                    )}
                  />
                ) : null}
                {showPendingManualEntry ? (
                  <ProjectInfoCard
                    className={"!border-s-teal-500"}
                    countClassName={"text-teal-600"}
                    iconClassName={"bg-teal-100 text-teal-600"}
                    icon={<PenLine size={28} />}
                    title={t("dashboard.pending_manual_entries")}
                    count={formatLocalizedNumber(attendanceCountData?.pendingManualEntries ?? 0, lng)}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingManualEntries,
                      `/manual-entry?status=${ManualEntryRequestStatus.PENDING}&workforce=employee`
                    )}
                  />
                ) : null}
                {showPendingPenalties ? (
                  <ProjectInfoCard
                    className={"!border-s-yellow-500"}
                    countClassName={"text-yellow-600"}
                    iconClassName={"bg-yellow-100 text-yellow-600"}
                    icon={<Banknote size={28} />}
                    title={t("dashboard.pending_penalty_requests")}
                    count={formatLocalizedNumber(attendanceCountData?.pendingPenalties ?? 0, lng)}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingPenalties,
                      `/penalties/list?status=PENDING&workforce=employee`
                    )}
                  />
                ) : null}
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6">
                {showPendingApprovals ? (
                  <ProjectInfoCard
                    className={"!border-s-amber-500"}
                    countClassName={"text-amber-600"}
                    iconClassName={"bg-amber-100 text-amber-600"}
                    icon={<ClipboardCheck size={28} />}
                    title={t("dashboard.pending_attendance_approvals_site_supervisors")}
                    count={formatLocalizedNumber(
                      attendanceCountData?.pendingApprovalsSiteSupervisors ?? 0,
                      lng
                    )}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingApprovalsSiteSupervisors,
                      variant === "site"
                        ? `/attendance-approval?siteStatus=${AttendanceApprovalStatus.PENDING}&companyStatus=${AttendanceApprovalStatus.PENDING}&workforce=siteSupervisor`
                        : `/attendance-approval?companyStatus=${AttendanceApprovalStatus.PENDING}&workforce=siteSupervisor`
                    )}
                  />
                ) : null}
                {showPendingLeave ? (
                  <ProjectInfoCard
                    className={"!border-s-purple-500"}
                    countClassName={"text-purple-600"}
                    iconClassName={"bg-purple-100 text-purple-600"}
                    icon={<CalendarClock size={28} />}
                    title={t("dashboard.pending_leave_requests_site_supervisors")}
                    count={formatLocalizedNumber(
                      attendanceCountData?.pendingLeaveRequestsSiteSupervisors ?? 0,
                      lng
                    )}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingLeaveRequestsSiteSupervisors,
                      variant === "site"
                        ? `/leave?siteStatus=${LeaveStatus.PENDING}&companyStatus=${LeaveStatus.PENDING}&workforce=siteSupervisor`
                        : `/leave?companyStatus=${LeaveStatus.PENDING}&workforce=siteSupervisor`
                    )}
                  />
                ) : null}
                {showPendingManualEntry ? (
                  <ProjectInfoCard
                    className={"!border-s-teal-500"}
                    countClassName={"text-teal-600"}
                    iconClassName={"bg-teal-100 text-teal-600"}
                    icon={<PenLine size={28} />}
                    title={t("dashboard.pending_manual_entries_site_supervisors")}
                    count={formatLocalizedNumber(
                      attendanceCountData?.pendingManualEntriesSiteSupervisors ?? 0,
                      lng
                    )}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingManualEntriesSiteSupervisors,
                      `/manual-entry?status=${ManualEntryRequestStatus.PENDING}&workforce=siteSupervisor`
                    )}
                  />
                ) : null}
                {showPendingPenalties ? (
                  <ProjectInfoCard
                    className={"!border-s-yellow-500"}
                    countClassName={"text-yellow-600"}
                    iconClassName={"bg-yellow-100 text-yellow-600"}
                    icon={<Banknote size={28} />}
                    title={t("dashboard.pending_penalty_requests_site_supervisors")}
                    count={formatLocalizedNumber(
                      attendanceCountData?.pendingPenaltiesSiteSupervisors ?? 0,
                      lng
                    )}
                    badgeVariant={"lightPrimary"}
                    onClick={redirectIfCount(
                      attendanceCountData?.pendingPenaltiesSiteSupervisors,
                      `/penalties/list?status=PENDING&workforce=siteSupervisor`
                    )}
                  />
                ) : null}
              </div>
            </>
          )}
          {(showPendingEmployeeComplaints ||
            showPendingSiteComplaints ||
            showPendingEmployeeTickets ||
            showPendingSiteTickets ||
            showPendingProfile ||
            showPendingMissedSelfie) && (
            <div
              className={
                showPendingApprovals ||
                showPendingLeave ||
                showPendingManualEntry ||
                showPendingPenalties
                  ? "mt-4 space-y-4"
                  : "space-y-4"
              }
            >
              {(showPendingEmployeeComplaints ||
                showPendingSiteComplaints ||
                showPendingMissedSelfie) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6">
                  {showPendingEmployeeComplaints ? (
                    <ProjectInfoCard
                      className={"!border-s-indigo-500"}
                      countClassName={"text-indigo-600"}
                      iconClassName={"bg-indigo-100 text-indigo-600"}
                      icon={<MessageSquareWarning size={28} />}
                      title={t("dashboard.pending_employee_complaints")}
                      count={formatLocalizedNumber(
                        attendanceCountData?.pendingEmployeeComplaints ?? 0,
                        lng
                      )}
                      badgeVariant={"lightPrimary"}
                      onClick={redirectIfCount(
                        attendanceCountData?.pendingEmployeeComplaints,
                        variant === "site"
                          ? "/complain/guard"
                          : `/complain/guard?reviewStatus=${ComplainReviewStatus.PENDING_REVIEW}`
                      )}
                    />
                  ) : null}
                  {showPendingSiteComplaints ? (
                    <>
                      <ProjectInfoCard
                        className={"!border-s-violet-500"}
                        countClassName={"text-violet-600"}
                        iconClassName={"bg-violet-100 text-violet-600"}
                        icon={<MapPin size={28} />}
                        title={
                          t("dashboard.pending_site_management_complaints") ||
                          t("dashboard.pending_site_complaints")
                        }
                        count={formatLocalizedNumber(
                          attendanceCountData?.pendingSiteManagementComplaints ??
                            attendanceCountData?.pendingSiteComplaints ??
                            0,
                          lng
                        )}
                        badgeVariant={"lightPrimary"}
                        onClick={redirectIfCount(
                          attendanceCountData?.pendingSiteManagementComplaints ??
                            attendanceCountData?.pendingSiteComplaints,
                          `/complain/site-management?reviewStatus=${ComplainReviewStatus.PENDING_REVIEW}`
                        )}
                      />
                      <ProjectInfoCard
                        className={"!border-s-violet-500"}
                        countClassName={"text-violet-600"}
                        iconClassName={"bg-violet-100 text-violet-600"}
                        icon={<MapPin size={28} />}
                        title={
                          t("dashboard.pending_site_supervisor_complaints") ||
                          "Pending site supervisor complaints"
                        }
                        count={formatLocalizedNumber(
                          attendanceCountData?.pendingSiteSupervisorComplaints ?? 0,
                          lng
                        )}
                        badgeVariant={"lightPrimary"}
                        onClick={redirectIfCount(
                          attendanceCountData?.pendingSiteSupervisorComplaints,
                          `/complain/site-supervisor?reviewStatus=${ComplainReviewStatus.PENDING_REVIEW}`
                        )}
                      />
                    </>
                  ) : null}
                  {showPendingMissedSelfie ? (
                    <ProjectInfoCard
                      className={"!border-s-fuchsia-500"}
                      countClassName={"text-fuchsia-600"}
                      iconClassName={"bg-fuchsia-100 text-fuchsia-600"}
                      icon={<Camera size={28} />}
                      title={t("dashboard.pending_missed_selfie_actions")}
                      count={formatLocalizedNumber(
                        attendanceCountData?.pendingMissedSelfieActions ?? 0,
                        lng
                      )}
                      badgeVariant={"lightPrimary"}
                      onClick={redirectIfCount(
                        attendanceCountData?.pendingMissedSelfieActions,
                        "/selfie-reminders/missed?tab=missed"
                      )}
                    />
                  ) : null}
                </div>
              )}
              {(showPendingEmployeeTickets ||
                showPendingSiteTickets ||
                showPendingProfile) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6">
                  {showPendingEmployeeTickets ? (
                    <ProjectInfoCard
                      className={"!border-s-sky-500"}
                      countClassName={"text-sky-600"}
                      iconClassName={"bg-sky-100 text-sky-600"}
                      icon={<Headset size={28} />}
                      title={t("dashboard.pending_employee_support_tickets")}
                      count={formatLocalizedNumber(
                        attendanceCountData?.pendingEmployeeSupportTickets ?? 0,
                        lng
                      )}
                      badgeVariant={"lightPrimary"}
                      onClick={redirectIfCount(
                        attendanceCountData?.pendingEmployeeSupportTickets,
                        variant === "site"
                          ? "/support-ticket/guards"
                          : `/support-ticket/guard?reviewStatus=${ComplainReviewStatus.PENDING_REVIEW}`
                      )}
                    />
                  ) : null}
                  {showPendingSiteTickets ? (
                    <>
                      <ProjectInfoCard
                        className={"!border-s-blue-500"}
                        countClassName={"text-blue-600"}
                        iconClassName={"bg-blue-100 text-blue-600"}
                        icon={<Building2 size={28} />}
                        title={
                          t("dashboard.pending_site_management_support_tickets") ||
                          t("dashboard.pending_site_support_tickets")
                        }
                        count={formatLocalizedNumber(
                          attendanceCountData?.pendingSiteManagementSupportTickets ??
                            attendanceCountData?.pendingSiteSupportTickets ??
                            0,
                          lng
                        )}
                        badgeVariant={"lightPrimary"}
                        onClick={redirectIfCount(
                          attendanceCountData?.pendingSiteManagementSupportTickets ??
                            attendanceCountData?.pendingSiteSupportTickets,
                          `/support-ticket/site-management?reviewStatus=${ComplainReviewStatus.PENDING_REVIEW}`
                        )}
                      />
                      <ProjectInfoCard
                        className={"!border-s-blue-500"}
                        countClassName={"text-blue-600"}
                        iconClassName={"bg-blue-100 text-blue-600"}
                        icon={<Building2 size={28} />}
                        title={
                          t("dashboard.pending_site_supervisor_support_tickets") ||
                          "Pending site supervisor support tickets"
                        }
                        count={formatLocalizedNumber(
                          attendanceCountData?.pendingSiteSupervisorSupportTickets ?? 0,
                          lng
                        )}
                        badgeVariant={"lightPrimary"}
                        onClick={redirectIfCount(
                          attendanceCountData?.pendingSiteSupervisorSupportTickets,
                          `/support-ticket/site-supervisor?reviewStatus=${ComplainReviewStatus.PENDING_REVIEW}`
                        )}
                      />
                    </>
                  ) : null}
                  {showPendingProfile ? (
                    <ProjectInfoCard
                      className={"!border-s-rose-500"}
                      countClassName={"text-rose-600"}
                      iconClassName={"bg-rose-100 text-rose-600"}
                      icon={<UserPen size={28} />}
                      title={t("dashboard.pending_profile_requests")}
                      count={formatLocalizedNumber(
                        attendanceCountData?.pendingProfileRequests ?? 0,
                        lng
                      )}
                      badgeVariant={"lightPrimary"}
                      onClick={redirectIfCount(
                        attendanceCountData?.pendingProfileRequests,
                        variant === "site"
                          ? `/profile-update-requests?siteStatus=${ProfileUpdateStatus.PENDING}`
                          : `/profile-update-requests?companyStatus=${ProfileUpdateStatus.PENDING}`
                      )}
                    />
                  ) : null}
                </div>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};

const DashboardPage = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
  const [loading, setLoading] = useState(false);
  const [packageRevenueYear, setPackageRevenueYear] = useState(moment().year().toString());
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = adminData?.userType;
  const { permissions } = permissionProvider();
  const routeParams = useParams() as { lng: string; webUser: string };
  const router = useRouter();
  const isCompany = userType === UserType.COMPANY;
  const isSupervisor = userType === UserType.COMPANY_ROLE;
  const isSite =
    userType === UserType.SITE_MANAGEMENT;

  // Mirror sidebar menu permission gates so dashboard only shows allowed modules
  const canViewSiteManagement =
    isCompany || (isSupervisor && permissions.includes("site_list"));
  const canViewSiteSupervisor =
    isCompany || (isSupervisor && permissions.includes("site_supervisor_list"));

  const moduleVisibility: DashboardModuleVisibility = {
    sites: isCompany || isSite || canViewSiteManagement,
    employees: isCompany || isSite || (isSupervisor && permissions.includes("employee_list")),
    attendance: isCompany || isSite || (isSupervisor && permissions.includes("attendance_list")),
    // Site dashboard: hide pending-request cards (attendance / leave / profile / complain / tickets)
    attendanceApproval:
      isCompany || (isSupervisor && permissions.includes("attendance_approval_list")),
    leave: isCompany || (isSupervisor && permissions.includes("leave_list")),
    manualEntry: isCompany || (isSupervisor && permissions.includes("manual_entry_list")),
    profileRequest:
      isCompany || (isSupervisor && permissions.includes("view_request_profile_list")),
    complain: isCompany || (isSupervisor && permissions.includes("complaint_list")),
    supportTicketManaged:
      isCompany || (isSupervisor && permissions.includes("supervisor_support_ticket_list")),
    penalty: isCompany || (isSupervisor && permissions.includes("penalty_list")),
    missedSelfie: isCompany || (isSupervisor && permissions.includes("missed_selfie_list")),
  };

  const openCompanySupportTickets = () => {
    router.push(`/${routeParams.lng}/${routeParams.webUser}/support-ticket?status=1`);
  };

  const openEmployeeList = (isActive?: boolean) => {
    const query = isActive ? "?isActive=1" : "";
    router.push(`/${routeParams.lng}/${routeParams.webUser}/guard/list${query}`);
  };

  const renderActiveEmployeeCard = () => (
    <ProjectInfoCard
      className={"!border-s-green-500"}
      countClassName={"text-green-600"}
      iconClassName={"bg-green-100 text-green-600"}
      icon={<UserCheck size={28} />}
      title={t("dashboard.active_employees")}
      count={formatLocalizedNumber(cardData?.guard?.activeGuards ?? 0, lng)}
      onClick={() => openEmployeeList(true)}
    />
  );

  const renderTotalEmployeeCard = () => (
    <ProjectInfoCard
      className={"!border-s-primary"}
      countClassName={"text-primary"}
      iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
      icon={<Users size={28} />}
      title={t("dashboard.total_guards")}
      count={formatLocalizedNumber(cardData?.guard?.totalGuards ?? 0, lng)}
      badgeCount={`${formatLocalizedNumber(cardData?.guard?.todayGuards ?? 0, lng)} ${t(
        "dashboard.today"
      )}`}
      badgeVariant={"lightPrimary"}
      text={t("dashboard.new_guards_today")}
      onClick={() => openEmployeeList()}
    />
  );

  const renderAdminTotalEmployeeCard = () => (
    <ProjectInfoCard
      className={"!border-s-primary"}
      countClassName={"text-primary"}
      iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
      icon={<Users size={28} />}
      title={t("dashboard.total_guards")}
      count={formatLocalizedNumber(cardData?.guard?.totalGuards ?? 0, lng)}
      badgeCount={`${formatLocalizedNumber(cardData?.guard?.todayGuards ?? 0, lng)} ${t(
        "dashboard.today"
      )}`}
      badgeVariant={"lightPrimary"}
      text={t("dashboard.new_guards_today")}
    />
  );

  const canViewSosAlerts =
    [UserType.ADMIN, UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_sos_list")) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("sos_list"));

  const { data: cardData } = useQuery(
    useMemo(() => ["dashboardCard"], []),
    async () => {
      setLoading(true);
      const response = await dashboardCards();
      setLoading(false);
      if (response?.status == 2) {
        handleApiError(response);
      }
      return response?.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  );

  const needsAttendanceSummary =
    moduleVisibility.attendance ||
    moduleVisibility.attendanceApproval ||
    moduleVisibility.leave ||
    moduleVisibility.manualEntry ||
    moduleVisibility.profileRequest ||
    moduleVisibility.complain ||
    moduleVisibility.supportTicketManaged ||
    moduleVisibility.penalty ||
    moduleVisibility.missedSelfie;

  const { data: attendanceCountData } = useQuery(
    useMemo(() => ["todayAttendanceSummary"], []),
    async () => {
      const response = await todayAttendanceSummary();
      if (response?.status == 2) {
        handleApiError(response);
      }
      return response?.data;
    },
    {
      enabled:
        [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT].includes(userType) &&
        needsAttendanceSummary,
      refetchOnWindowFocus: false,
    }
  );

  const { data: packageRevenueData } = useQuery(
    useMemo(() => ["packageRevenue", packageRevenueYear], [packageRevenueYear]),
    async () => {
      setLoading(true);
      const response = await packageRevenue({ year: packageRevenueYear });
      setLoading(false);
      if (response?.status == 2) {
        handleApiError(response);
      }
      return response?.data;
    },
    {
      enabled: [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType),
      refetchOnWindowFocus: false,
    }
  );
  const renderDashboardCards = () => {
    switch (userType) {
      case 1:
      case 2: // Admin
        return (
          <>
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
              icon={<Building2 size={28} />}
              title={t("dashboard.total_companies")}
              count={formatLocalizedNumber(cardData?.company?.totalCompanies ?? 0, lng)}
              badgeCount={`${formatLocalizedNumber(cardData?.company?.todayCompanies ?? 0, lng)} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_companies_today")}
            />
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
              icon={<MapPin size={28} />}
              title={t("dashboard.total_site_management")}
              count={formatLocalizedNumber(cardData?.sites?.totalSiteManagement ?? cardData?.sites?.totalSites ?? 0, lng)}
              badgeCount={`${formatLocalizedNumber(cardData?.sites?.todaySiteManagement ?? cardData?.sites?.todaySites ?? 0, lng)} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_site_management_today")}
            />
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
              icon={<UserRound size={28} />}
              title={t("dashboard.total_site_supervisors")}
              count={formatLocalizedNumber(cardData?.sites?.totalSiteSupervisors ?? 0, lng)}
              badgeCount={`${formatLocalizedNumber(cardData?.sites?.todaySiteSupervisors ?? 0, lng)} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_site_supervisors_today")}
            />
            {renderAdminTotalEmployeeCard()}
            <div className="col-span-full">
              <p className="text-sm font-medium text-muted-foreground mb-3 mt-6">{t("dashboard.pending_requests")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6">
                <ProjectInfoCard
                  className={"!border-s-blue-500"}
                  countClassName={"text-blue-600"}
                  iconClassName={"bg-blue-100 text-blue-600"}
                  icon={<Building2 size={28} />}
                  title={t("dashboard.pending_company_support_tickets")}
                  count={formatLocalizedNumber(cardData?.supportTicket?.pendingCompanySupportTickets ?? 0, lng)}
                  badgeVariant={"lightPrimary"}
                  onClick={openCompanySupportTickets}
                />
              </div>
            </div>
          </>
        );
      case 3:
      case 4: // Company / Supervisor
        return (
          <>
            {canViewSiteManagement ? (
              <ProjectInfoCard
                className={"!border-s-primary"}
                countClassName={"text-primary"}
                iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
                icon={<MapPin size={28} />}
                title={t("dashboard.total_site_management")}
                count={formatLocalizedNumber(cardData?.sites?.totalSiteManagement ?? cardData?.sites?.totalSites ?? 0, lng)}
                badgeCount={`${formatLocalizedNumber(cardData?.sites?.todaySiteManagement ?? cardData?.sites?.todaySites ?? 0, lng)} ${t(
                  "dashboard.today"
                )}`}
                badgeVariant={"lightPrimary"}
                text={t("dashboard.new_site_management_today")}
                onClick={() => router.push(`/${routeParams.lng}/${routeParams.webUser}/site/list`)}
              />
            ) : null}
            {canViewSiteSupervisor ? (
              <ProjectInfoCard
                className={"!border-s-primary"}
                countClassName={"text-primary"}
                iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
                icon={<UserRound size={28} />}
                title={t("dashboard.total_site_supervisors")}
                count={formatLocalizedNumber(cardData?.sites?.totalSiteSupervisors ?? 0, lng)}
                badgeCount={`${formatLocalizedNumber(cardData?.sites?.todaySiteSupervisors ?? 0, lng)} ${t(
                  "dashboard.today"
                )}`}
                badgeVariant={"lightPrimary"}
                text={t("dashboard.new_site_supervisors_today")}
                onClick={() => router.push(`/${routeParams.lng}/${routeParams.webUser}/site-supervisor/list`)}
              />
            ) : null}
            {moduleVisibility.employees ? renderTotalEmployeeCard() : null}
            {moduleVisibility.employees ? renderActiveEmployeeCard() : null}
            <TodayAttendanceCards
              t={t}
              lng={lng}
              variant="company"
              visibility={moduleVisibility}
              attendanceCountData={attendanceCountData}
            />
          </>
        );
      case UserType.SITE_MANAGEMENT: // Site
        return (
          <>
            {moduleVisibility.employees ? renderTotalEmployeeCard() : null}
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
              icon={<UserRound size={28} />}
              title={t("dashboard.total_visitors")}
              count={formatLocalizedNumber(cardData?.visitor?.totalVisitors ?? 0, lng)}
              badgeCount={`${formatLocalizedNumber(cardData?.visitor?.todayVisitors ?? 0, lng)} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_visitors_today")}
            />
            {moduleVisibility.employees ? renderActiveEmployeeCard() : null}
            <TodayAttendanceCards
              t={t}
              lng={lng}
              variant="site"
              visibility={moduleVisibility}
              attendanceCountData={attendanceCountData}
            />
          </>
        );
      default:
        return null;
    }
  };

  const showCeoWarning = userType === UserType.COMPANY && cardData && cardData.isCeoAssigned === false;

  return (
    <ContentLayout title={t("general_module.dashboard")}>
      {/* Real-Time SOS Alerts on Dashboard */}
      {canViewSosAlerts && <DashboardSosAlerts />}

      {showCeoWarning && (
        <div className="mb-6 p-4 border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 rounded-lg flex items-start gap-3 shadow-sm">
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-amber-500" />
          <div>
            <p className="font-semibold text-sm">
              {t("ticket.no_ceo_user_assigned_warning") !== "ticket.no_ceo_user_assigned_warning"
                ? t("ticket.no_ceo_user_assigned_warning")
                : "Action Required: No user is currently assigned to the CEO role. Please assign a user to the CEO role to ensure support tickets can escalate correctly."}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xxl:grid-cols-4 gap-4 2xl:gap-6 mb-6">
        {renderDashboardCards()}
      </div>


      <div
        className={cn(
          "",
          [UserType.ADMIN].includes(userType)
            ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xxl:grid-cols-2 gap-6"
            : [UserType.SUB_ADMIN].includes(userType) &&
            permissions.includes("company_list") &&
            "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xxl:grid-cols-2 gap-6"
        )}
      >
        <div className="mb-6">
          {[UserType.ADMIN, UserType.SUB_ADMIN].includes(userType) ? (
            <AreaChartCompo
              rightGraph={packageRevenueData}
              selectedYear={packageRevenueYear}
              onYearChange={(year) => setPackageRevenueYear(year)}
            />
          ) : null}
        </div>
        <div>
          {[UserType.ADMIN].includes(userType) ? (
            <CompanyTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />
          ) : [UserType.SUB_ADMIN].includes(userType) && permissions.includes("company_list") ? (
            <CompanyTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />
          ) : [UserType.COMPANY].includes(userType) ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Site Table - Left */}
              <SiteTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />

              {/* Guard Table - Right */}
              <GuardTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />
            </div>
          ) : [UserType.COMPANY_ROLE].includes(userType) ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Show Site Table if permission */}
              {permissions.includes("site_list") && (
                <SiteTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />
              )}

              {/* Show Guard Table if permission */}
              {permissions.includes("employee_list") && (
                <GuardTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />
              )}
            </div>
          ) : null}
        </div>
      </div>

      {(isCompany ||
        (isSupervisor && permissions.includes("employee_availability_list")) ||
        canViewSiteManagement ||
        canViewSiteSupervisor) && (
        <WorkforceAvailabilitySection
          t={t}
          lng={lng}
          tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto"
          showAvailability={
            isCompany || (isSupervisor && permissions.includes("employee_availability_list"))
          }
          showUnassigned={isCompany || canViewSiteManagement || canViewSiteSupervisor}
        />
      )}
    </ContentLayout>
  );
};

export default DashboardPage;
