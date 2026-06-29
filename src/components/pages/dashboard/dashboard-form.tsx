"use client";
import ProjectInfoCard from "@/components/common/dashboard/ProjectInfoCard";
import { ContentLayout } from "@/components/layout/contentLayout";
import { Building2, Users, MapPin, ClipboardList, UserRound, Clock, UserX, Timer, CalendarOff, ClipboardCheck, CalendarClock, PenLine, AlertTriangle, UserPen } from "lucide-react";
import { useQuery } from "react-query";
import { useMemo, useState } from "react";
import { dashboardCards, packageRevenue, todayAttendanceSummary } from "@/actions/authAction";
import CompanyTable from "@/components/common/dashboard/companyTable";
import SiteTable from "@/components/common/dashboard/siteTable";
import TaskTable from "@/components/common/dashboard/taskTable";
import { AreaChartCompo } from "@/components/common/chat/AreaChartCompo";
import moment from "moment";
import { AttendanceApprovalStatus, DailyAttendanceStatus, LeaveStatus, ManualEntryRequestStatus, ProfileUpdateStatus, UserType } from "@/actions/clientCommon";
import { cn } from "@/lib/utils";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import permissionProvider from "@/context/PermissionProvider";
import GuardTable from "@/components/common/dashboard/guardTable";
import GuardAvailabilityTable from "@/components/common/dashboard/GuardAvailabilityTable";
import { formatLocalizedNumber } from "@/utils/numeralUtils";

import DashboardSosAlerts from "@/components/common/dashboard/DashboardSosAlerts";

type TodayAttendanceCardsProps = {
  t: (key: string) => string;
  lng: string;
  variant: "company" | "site";
  attendanceCountData?: {
    onTime?: number;
    onDuty?: number;
    notIn?: number;
    late?: number;
    onLeave?: number;
    pendingApprovals?: number;
    pendingLeaveRequests?: number;
    pendingManualEntries?: number;
    pendingProfileRequests?: number;
  };
};

const TodayAttendanceCards = ({
  t,
  lng,
  variant,
  attendanceCountData,
}: TodayAttendanceCardsProps) => {
  const params = useParams() as { lng: string; webUser: string };

  const openInNewTab = (path: string) => {
    window.open(`/${params.lng}/${params.webUser}${path}`, "_blank", "noopener,noreferrer");
  };

  const redirectIfCount = (count: number | undefined, path: string) =>
    (count ?? 0) > 0 ? () => openInNewTab(path) : undefined;

  return (
    <div className="col-span-full">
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
            "/attendance?checkInTiming=onTime&today=1"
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
            "/attendance?checkInTiming=late&today=1"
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
            `/attendance?status=${DailyAttendanceStatus.ABSENT}&today=1`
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
            `/attendance?status=${DailyAttendanceStatus.LEAVE}&today=1`
          )}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 2xl:gap-6 mt-4">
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
              ? `/attendance-approval?siteStatus=${AttendanceApprovalStatus.PENDING}&companyStatus=${AttendanceApprovalStatus.PENDING}`
              : `/attendance-approval?companyStatus=${AttendanceApprovalStatus.PENDING}`
          )}
        />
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
              ? `/leave?siteStatus=${LeaveStatus.PENDING}&companyStatus=${LeaveStatus.PENDING}`
              : `/leave?companyStatus=${LeaveStatus.PENDING}`
          )}
        />
        {variant === "company" ? (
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
              `/manual-entry?status=${ManualEntryRequestStatus.PENDING}`
            )}
          />
        ) : null}
        <ProjectInfoCard
          className={"!border-s-rose-500"}
          countClassName={"text-rose-600"}
          iconClassName={"bg-rose-100 text-rose-600"}
          icon={<UserPen size={28} />}
          title={t("dashboard.pending_profile_requests")}
          count={formatLocalizedNumber(attendanceCountData?.pendingProfileRequests ?? 0, lng)}
          badgeVariant={"lightPrimary"}
          onClick={redirectIfCount(
            attendanceCountData?.pendingProfileRequests,
            variant === "site"
              ? `/profile-update-requests?siteStatus=${ProfileUpdateStatus.PENDING}`
              : `/profile-update-requests?companyStatus=${ProfileUpdateStatus.PENDING}`
          )}
        />
      </div>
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

  const canViewSosAlerts =
    [UserType.ADMIN, UserType.COMPANY, UserType.SITES].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_sos_list")) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("sos_list"));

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
      enabled: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES].includes(userType),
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
              title={t("dashboard.total_sites")}
              count={formatLocalizedNumber(cardData?.sites?.totalSites ?? 0, lng)}
              badgeCount={`${formatLocalizedNumber(cardData?.sites?.todaySites ?? 0, lng)} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_sites_today")}
            />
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
          </>
        );
      case 3:
      case 4: // Company
        return (
          <>
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
              icon={<MapPin size={28} />}
              title={t("dashboard.total_sites")}
              count={formatLocalizedNumber(cardData?.sites?.totalSites ?? 0, lng)}
              badgeCount={`${formatLocalizedNumber(cardData?.sites?.todaySites ?? 0, lng)} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_sites_today")}
            />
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
            <TodayAttendanceCards
              t={t}
              lng={lng}
              variant="company"
              attendanceCountData={attendanceCountData}
            />
          </>
        );
      case 8: // Site
        return (
          <>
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
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary dark:bg-white/10 dark:text-white"}
              icon={<ClipboardList size={28} />}
              title={t("dashboard.total_tasks")}
              count={formatLocalizedNumber(cardData?.task?.totalTasks ?? 0, lng)}
              badgeCount={`${formatLocalizedNumber(cardData?.task?.todayTasks ?? 0, lng)} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_tasks_today")}
            />
            <TodayAttendanceCards
              t={t}
              lng={lng}
              variant="site"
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
          ) : [UserType.SUPERVISOR].includes(userType) ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Show Site Table if permission */}
              {permissions.includes("site_list") && (
                <SiteTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />
              )}

              {/* Show Guard Table if permission */}
              {permissions.includes("guard_list") && (
                <GuardTable t={t} tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto" lng={lng} />
              )}
            </div>
          ) : [UserType.SITES].includes(userType) ? (
            <TaskTable t={t} lng={lng} />
          ) : null}
        </div>
      </div>

      {[UserType.COMPANY].includes(userType) && (
        <GuardAvailabilityTable
          t={t}
          lng={lng}
          tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto"
        />
      )}
      {[UserType.SUPERVISOR].includes(userType) && permissions.includes("employee_availability_list") && (
        <GuardAvailabilityTable
          t={t}
          lng={lng}
          tableClass="md:max-h-[440px] theme-scrollbar md:overflow-y-auto"
        />
      )}
    </ContentLayout>
  );
};

export default DashboardPage;
