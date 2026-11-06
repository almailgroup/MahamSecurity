import permissionProvider from "@/context/PermissionProvider";
import { SocketContext } from "@/context/SocketProvider";
import { useTranslation } from "@/i18n/client";
import { useParams, useSearchParams } from "next/navigation";
import DashboardIcon from "../icons/sidebar/DashboardIcon";
import GuardIcon from "../icons/sidebar/GuardIcon";
import SitesIcon from "../icons/sidebar/SitesIcon";
import InstructionIcon from "../icons/sidebar/InstructionIcon";
import SchedulingIcon from "../icons/sidebar/SchedulingIcon";
import LeavePolicyIcon from "../icons/sidebar/LeavePolicyIcon";
import SettingsIcon from "../icons/sidebar/SettingsIcon";
import VisitorsIcon from "../icons/sidebar/VisitorsIcon";
import AttendanceIcon from "../icons/sidebar/AttendanceIcon";
import { UserType } from "@/actions/clientCommon";
import LeaveIcon from "../icons/sidebar/LeaveIcon";
import PayrollIcon from "../icons/sidebar/PayrollIcon";
import TaskIcon from "../icons/sidebar/TaskIcon";
import SupportTicketIcon from "../icons/sidebar/SupportTicketIcon";
import RolePermissionIcon from "../icons/sidebar/RolePermissionIcon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { NotebookTabs, ListTodo, FileWarning, MessageSquare, Camera, Banknote, CircleDollarSign, Newspaper, Megaphone, Package, Siren, Layers, UserCheck } from "lucide-react";
import { useContext, useMemo } from "react";
import { useQuery } from "react-query";
import { todayAttendanceSummary } from "@/actions/authAction";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import {
  canAddAttendanceApprovals,
  canAddManualEntries,
  canReviewManualEntries,
} from "@/helpers/attendanceManualApprovalHelper";

type Submenu = {
  href: string;
  label: string;
  active: boolean;
  badgeCount?: number;
  nestedSubMenu?: Submenu[];
};

type Menu = {
  href: string;
  label: string;
  active: boolean;
  icon: JSX.Element;
  badgeCount?: number;
  submenus: Submenu[];
};

type Group = {
  groupLabel: string;
  menus: Menu[];
};

export function useMenuList(pathname: string): Group[] {
  const { admin, permissions } = permissionProvider();

  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { chatUnreadCount } = useContext(SocketContext);
  const hasSubAdmin = admin == 1;
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng);
  const searchParams = useSearchParams();
  const ticketType = searchParams?.get("type");
  const pendingChatUnread = Number(chatUnreadCount) || 0;

  const canFetchPendingApprovals = [
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
    UserType.ADMIN,
    UserType.SUB_ADMIN,
  ].includes(Number(adminData?.userType));

  const { data: pendingSummary } = useQuery(
    useMemo(() => [SIDEBAR_PENDING_COUNTS_QUERY_KEY, adminData?._id], [adminData?._id]),
    async () => {
      const response = await todayAttendanceSummary();
      if (response?.status === 2) return null;
      return response?.data as {
        pendingApprovals?: number;
        pendingApprovalsSiteSupervisors?: number;
        pendingPenalties?: number;
        pendingPenaltyAttendanceApprovals?: number;
        pendingPenaltyManualEntries?: number;
        pendingManualEntries?: number;
        pendingMissedSelfieActions?: number;
        pendingLeaveRequests?: number;
        pendingLeaveRequestsSiteSupervisors?: number;
        pendingProfileRequests?: number;
        pendingAccountDeleteRequests?: number;
        pendingAccountDeleteRequestsEmployee?: number;
        pendingAccountDeleteRequestsSiteManagement?: number;
        pendingAccountDeleteRequestsSiteSupervisor?: number;
        pendingAccountDeleteRequestsCompanyRole?: number;
        pendingAccountDeleteRequestsCompany?: number;
        pendingAccountDeleteRequestsSubAdmin?: number;
        pendingSiteManagementIncidentReports?: number;
        pendingSiteSupervisorIncidentReports?: number;
        pendingGuardIncidentReports?: number;
        pendingSiteComplaints?: number;
        pendingSiteManagementComplaints?: number;
        pendingSiteSupervisorComplaints?: number;
        pendingEmployeeComplaints?: number;
        pendingSiteTasks?: number;
        pendingEmployeeTasks?: number;
        pendingAdminSupportTickets?: number;
        pendingEmployeeSupportTickets?: number;
        pendingSiteSupportTickets?: number;
        pendingSiteManagementSupportTickets?: number;
        pendingSiteSupervisorSupportTickets?: number;
      } | null;
    },
    {
      enabled: canFetchPendingApprovals && Boolean(adminData?._id),
      refetchOnWindowFocus: false,
    }
  );

  // Hide approval badges when the user cannot approve/reject (e.g. site management view-only).
  const canActOnAttendanceApprovals = canAddAttendanceApprovals(
    adminData?.userType,
    permissions
  );
  const pendingAttendanceApprovals = canActOnAttendanceApprovals
    ? Number(pendingSummary?.pendingApprovals ?? 0) +
      Number(pendingSummary?.pendingApprovalsSiteSupervisors ?? 0)
    : 0;
  const pendingPenalties = Number(pendingSummary?.pendingPenalties ?? 0);
  // Hide Manual Entry pending badges when the user cannot create/cancel/review them.
  const canActOnManualEntries =
    canAddManualEntries(adminData?.userType, permissions) ||
    canReviewManualEntries(adminData?.userType, permissions);
  const pendingManualEntries = canActOnManualEntries
    ? Number(pendingSummary?.pendingManualEntries ?? 0)
    : 0;
  // Site management does not show leave, penalty, or task pending counts. Employee Requests / missed selfie stay hidden too.
  const isSiteManagementUser = adminData?.userType === UserType.SITE_MANAGEMENT;
  const pendingLeaveRequests = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingLeaveRequests ?? 0) +
      Number(pendingSummary?.pendingLeaveRequestsSiteSupervisors ?? 0);
  const pendingMissedSelfieActions = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingMissedSelfieActions ?? 0);
  const pendingProfileRequests = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingProfileRequests ?? 0);
  const pendingAccountDeleteRequests = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingAccountDeleteRequests ?? 0);
  const pendingAccountDeleteRequestsEmployee = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingAccountDeleteRequestsEmployee ?? 0);
  const pendingAccountDeleteRequestsSiteManagement = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingAccountDeleteRequestsSiteManagement ?? 0);
  const pendingAccountDeleteRequestsSiteSupervisor = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingAccountDeleteRequestsSiteSupervisor ?? 0);
  const pendingAccountDeleteRequestsCompanyRole = isSiteManagementUser
    ? 0
    : Number(pendingSummary?.pendingAccountDeleteRequestsCompanyRole ?? 0);
  const pendingAccountDeleteRequestsCompany = Number(
    pendingSummary?.pendingAccountDeleteRequestsCompany ?? 0
  );
  const pendingAccountDeleteRequestsSubAdmin = Number(
    pendingSummary?.pendingAccountDeleteRequestsSubAdmin ?? 0
  );
  const pendingSiteManagementIncidentReports = Number(
    pendingSummary?.pendingSiteManagementIncidentReports ?? 0
  );
  const pendingSiteSupervisorIncidentReports = Number(
    pendingSummary?.pendingSiteSupervisorIncidentReports ?? 0
  );
  const pendingSiteIncidentReports =
    pendingSiteManagementIncidentReports + pendingSiteSupervisorIncidentReports;
  const pendingGuardIncidentReports = Number(pendingSummary?.pendingGuardIncidentReports ?? 0);
  const pendingSiteManagementComplaints = Number(
    pendingSummary?.pendingSiteManagementComplaints ??
      pendingSummary?.pendingSiteComplaints ??
      0
  );
  const pendingSiteSupervisorComplaints = Number(
    pendingSummary?.pendingSiteSupervisorComplaints ?? 0
  );
  const pendingSiteComplaints =
    pendingSiteManagementComplaints + pendingSiteSupervisorComplaints;
  const pendingEmployeeComplaints = Number(pendingSummary?.pendingEmployeeComplaints ?? 0);
  const pendingSiteTasks = Number(pendingSummary?.pendingSiteTasks ?? 0);
  const pendingEmployeeTasks = Number(pendingSummary?.pendingEmployeeTasks ?? 0);
  const pendingAdminSupportTickets = Number(pendingSummary?.pendingAdminSupportTickets ?? 0);
  const pendingEmployeeSupportTickets = Number(pendingSummary?.pendingEmployeeSupportTickets ?? 0);
  const pendingSiteManagementSupportTickets = Number(
    pendingSummary?.pendingSiteManagementSupportTickets ??
      pendingSummary?.pendingSiteSupportTickets ??
      0
  );
  const pendingSiteSupervisorSupportTickets = Number(
    pendingSummary?.pendingSiteSupervisorSupportTickets ?? 0
  );
  const pendingSiteSupportTickets =
    pendingSiteManagementSupportTickets + pendingSiteSupervisorSupportTickets;
  const pendingAttendanceMenuCount = pendingAttendanceApprovals + pendingManualEntries;
  // Sidebar Penalties = pending Penalty module reviews only.
  // Attendance/manual day-final (absent / half-day / penalty) stay under Attendance — not Penalties.
  const pendingPenaltiesMenuCount = isSiteManagementUser ? 0 : pendingPenalties;
  const pendingIncidentReportsMenuCount = pendingSiteIncidentReports + pendingGuardIncidentReports;
  const pendingComplaintsMenuCount = pendingSiteComplaints + pendingEmployeeComplaints;
  const pendingTasksMenuCount = isSiteManagementUser
    ? 0
    : pendingSiteTasks + pendingEmployeeTasks;
  const pendingSupportTicketsMenuCount =
    pendingEmployeeSupportTickets + pendingSiteSupportTickets;

  // const searchParams = useSearchParams() as { get: (key: string) => string | null };
  // const ticketId: any = searchParams.get("id")
  // const { data: userData } = useQuery(
  //   useMemo(() => ["ticketDetails", ticketId], [ticketId]),
  //   async () => {
  //     const response = await ticketDetails(ticketId);
  //     return response?.data
  //   },
  //   {
  //     enabled: !!ticketId,
  //     refetchOnWindowFocus: false,
  //   },
  // )

  const adminCmpList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("company_list"));
  const adminPackageList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("package_list"));
  const adminRolePermissionList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      (permissions.includes("admin_role_list") || permissions.includes("sub_admin_list")));
  const adminAccountDeleteRequestList = [UserType.ADMIN, UserType.SUB_ADMIN].includes(
    adminData.userType
  );
  const adminSupportTicketList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_support_ticket_list"));
  const adminCmsList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_cms_page_view"));
  const adminSendNotificationList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("admin_send_notification_list"));
  const adminSendEmailList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("admin_send_email_list"));
  const adminNewsList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_news_create_list"));
  // const adminSettingList = [UserType.ADMIN].includes(adminData.userType) || ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_setting_view"));
  const adminSettingList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("common_setting_view"));

  const cmpGuardTypeList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("employee_type_list"));
  const cmpGuardList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("employee_list"));
  const cmpNotesList =
    [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType);
  const adminNotesList =
    [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData.userType);

  const adminFeedbackList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("feedback_list"));
  const cmpEmployeeAvailabilityList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("employee_availability_list"));
  const cmpSiteManagementList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("site_list"));
  const cmpSiteSupervisorList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("site_supervisor_list"));
  const cmpSiteList = cmpSiteManagementList || cmpSiteSupervisorList;
  const cmpShiftingList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("shifting_list"));
  const cmpInstructionList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("instruction_list"));
  const cmpSchedulingList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("scheduling_list"));
  const cmpLeavePolicyList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("leave_policy_list"));
  const cmpCMSList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("company_cms_page_view"));
  const cmpSendNotificationList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("company_send_notification_list"));
  const cmpSendEmailList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      (permissions.includes("company_send_email_list") ||
        permissions.includes("company_send_email_add")));
  // News Assign is always visible for Company and all Supervisor roles
  const cmpNewsList =
    [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType);
  // News Create List is only visible when news_create_list permission is granted
  // Company owner always has Create News; Supervisor only if news_create_list is granted
  const cmpNewsManagementList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("news_create_list"));

  // Announcement: Assign is always visible for Company and all Supervisor roles
  const cmpAnnouncementList =
    [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType);
  // Announcement Create List is only visible when announcement_create_list permission is granted
  const cmpAnnouncementManagementList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("announcement_create_list"));
  const adminAnnouncementList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_announcement_create_list"));
  const adminPolicyList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      (permissions.includes("admin_policy_create_list") ||
       permissions.includes("admin_policy_list") ||
       permissions.includes("admin_policy_List")));

  // Policy: Assign is always visible for Company and all Supervisor roles
  const cmpPolicyList =
    [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType);
  // Policy Create List is only visible when policy_create_list permission is granted
  const cmpPolicyManagementList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      (permissions.includes("policy_create_list") ||
       permissions.includes("policy_list") ||
       permissions.includes("policy_List")));

  const cmpLeaveList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("leave_list"));
  const cmpPayrollList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("payroll_setting_list"));
  const cmpTaskList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("task_main_list"));
  const cmpSettingList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      (
        // permissions.includes("availability_setting_view") || // temporarily disabled
        permissions.includes("holiday_setting_view") ||
        // permissions.includes("leave_setting_view") || // temporarily disabled
        permissions.includes("common_setting_view") ||
        permissions.includes("selfie_reminder_setting_view") ||
        permissions.includes("grace_setting_view")
      ));
  const cmpVisitorList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("visitor_list"));
  const cmpAttendanceList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("attendance_list"));
  const cmpAttendanceApprovalList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("attendance_approval_list"));
  const cmpManualEntryList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("manual_entry_list"));
  const cmpAttendanceMenu =
    cmpAttendanceList || cmpAttendanceApprovalList || cmpManualEntryList;
  const cmpComplainList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("complaint_list"));
  const cmpRolePermissionList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      (permissions.includes("supervisor_role_list") || permissions.includes("supervisor_list")));
  const cmpSupportTicketAdmin =
    [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType);
  const cmpSupportTicketManaged =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("supervisor_support_ticket_list"));
  const cmpSupportTicketList = cmpSupportTicketAdmin || cmpSupportTicketManaged;
  const adminSosList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_sos_list"));
  const adminIncidentTypeList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("admin_incident_type_list"));
  const adminMastersMenu = adminIncidentTypeList;
  const cmpSosList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("sos_list"));
  const cmpProfileRequestList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("view_request_profile_list"));
  const cmpEmployeeActivationRequestList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("account_delete_req_list"));
  const cmpIncidentReportList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("incident_report_list"));
  const cmpPenaltyList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("penalty_list"));
  const cmpPenaltyOptionList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("penalty_option_list"));
  const cmpAssetList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("asset_list"));
  const cmpAssetCategoryList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("asset_category_list"));
  const cmpDeliveryList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("delivery_list"));
  const cmpDeliveryTypeList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("delivery_type_list"));
  const cmpMissedSelfieList =
    [UserType.COMPANY, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(
      adminData.userType
    ) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("missed_selfie_list"));
  const cmpPeerVerificationList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("peer_verification_list"));

  return [
    {
      groupLabel: "",
      menus: [
        {
          href: `${webUser}/dashboard`,
          label: t("general_module.dashboard"),
          active: pathname.includes("dashboard"),
          icon: <DashboardIcon className="size-5" />,
          submenus: [],
        },
      ],
    },

    // For admin and subadmin
    ...(adminCmpList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/company`,
              label: t("company_module.company"),
              active:
                (pathname.includes("company") && !pathname.includes("feedbacks") && !pathname.includes("notes")) ||
                pathname.includes("guard/list") ||
                pathname.includes("site/list") ||
                pathname.includes("guard/view") ||
                pathname.includes("site/view"),
              icon: <InstructionIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminPackageList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/package`,
              label: t("package.package"),
              active: pathname.includes("package"),
              icon: <Package className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminSosList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/sos`,
              label: t("sos.sos"),
              active: pathname.includes("/sos"),
              icon: <Siren className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminRolePermissionList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("role.role_permission"),
              active:
                pathname.includes("role/list") ||
                pathname.includes("role/add") ||
                pathname.includes("role/edit") ||
                pathname.includes("subadmin/list"),
              icon: <RolePermissionIcon className="size-5" />,
              submenus: [
                ...([UserType.ADMIN].includes(adminData.userType) ||
                  ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("sub_admin_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/subadmin/list`,
                      label: t("role.admin_list"),
                      active: pathname.includes("subadmin/list"),
                    },
                  ]
                  : []),
                ...([UserType.ADMIN].includes(adminData.userType) ||
                  ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_role_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/role/list`,
                      label: t("role.role_list"),
                      active:
                        pathname.includes("role/list") ||
                        pathname.includes("role/add") ||
                        pathname.includes("role/edit"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(adminAccountDeleteRequestList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("employee_activation_request.employee_activation_requests"),
              active: pathname.includes("employee-activation-requests"),
              icon: <GuardIcon className="size-5" />,
              badgeCount: pendingAccountDeleteRequests,
              submenus: [
                {
                  href: `/${lng}/${webUser}/employee-activation-requests?requesterUserType=${UserType.COMPANY}`,
                  label: t("company_module.company"),
                  active:
                    pathname.includes("employee-activation-requests") &&
                    searchParams?.get("requesterUserType") ===
                      String(UserType.COMPANY),
                  badgeCount: pendingAccountDeleteRequestsCompany,
                },
                // Admin only — Sub-admin cannot act on peer Sub-admin deletes
                ...([UserType.ADMIN].includes(adminData.userType)
                  ? [
                      {
                        href: `/${lng}/${webUser}/employee-activation-requests?requesterUserType=${UserType.SUB_ADMIN}`,
                        label: t("roles.sub_admin"),
                        active:
                          pathname.includes("employee-activation-requests") &&
                          searchParams?.get("requesterUserType") ===
                            String(UserType.SUB_ADMIN),
                        badgeCount: pendingAccountDeleteRequestsSubAdmin,
                      },
                    ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(adminNewsList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/news`,
              label: t("news.news"),
              active: pathname.includes("/news"),
              icon: <Newspaper className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminAnnouncementList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/announcement`,
              label: t("announcement.announcement"),
              active: pathname.includes("/announcement"),
              icon: <Megaphone className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminSendNotificationList || adminSendEmailList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("communications.communications"),
              active:
                pathname.includes("/send-notification") ||
                pathname.includes("/send-email"),
              icon: <MessageSquare className="size-5" />,
              submenus: [
                ...(adminSendNotificationList
                  ? [
                    {
                      href: `/${lng}/${webUser}/send-notification`,
                      label: t("send_notification.send_notification"),
                      active: pathname.includes("/send-notification"),
                    },
                  ]
                  : []),
                ...(adminSendEmailList
                  ? [
                    {
                      href: `/${lng}/${webUser}/send-email`,
                      label: t("send_email.send_email"),
                      active: pathname.includes("/send-email"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),
    ...(adminNotesList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("notes.notes_list") || "Notes",
              active: pathname.includes("notes"),
              icon: <NotebookTabs className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/notes/admin`,
                  label: t("roles.admin") || "Admin",
                  active: pathname.includes("notes/admin"),
                },
                ...([UserType.ADMIN].includes(adminData.userType) ||
                  ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_employee_list_notes"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/notes/company`,
                      label: t("company_module.company") || "Company",
                      active: pathname.includes("notes/company"),
                    },
                    {
                      href: `/${lng}/${webUser}/notes/site`,
                      label: t("site.site_management") || "Site Management",
                      active:
                        pathname.includes("notes/site") &&
                        !pathname.includes("notes/site-supervisor"),
                    },
                    {
                      href: `/${lng}/${webUser}/notes/site-supervisor`,
                      label: t("site.site_supervisor") || "Site Supervisor",
                      active: pathname.includes("notes/site-supervisor"),
                    },
                    {
                      href: `/${lng}/${webUser}/notes/guard`,
                      label: t("guard_module.guard") || "Employee",
                      active: pathname.includes("notes/guard"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),
    ...(adminPolicyList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/policy`,
              label: t("policy.policy") || "Policy",
              active: pathname.includes("/policy"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),
    ...(adminSupportTicketList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/support-ticket`,
              label: t("general_module.support_ticket"),
              active: pathname.includes("support-ticket") || pathname.includes("support-ticket/chat"),
              icon: <SupportTicketIcon className="size-5" />,
              badgeCount: pendingAdminSupportTickets,
              submenus: [],
            },
          ],
        },
      ]
      : []),
    ...([UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData.userType)
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/inbox`,
              label: t("inbox.title") || "Chat",
              active: pathname.includes("/inbox"),
              icon: <MessageSquare className="size-5" />,
              badgeCount: pendingChatUnread,
              submenus: [],
            },
          ],
        },
      ]
      : []),
    ...(adminFeedbackList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("feedback.feedbacks_list") || "Feedbacks",
              active: pathname.includes("feedbacks"),
              icon: <MessageSquare className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/feedbacks/admin`,
                  label: t("feedback.subadmin_feedback") || "Sub Admin Feedback",
                  active: pathname.includes("feedbacks/admin"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/company`,
                  label: t("feedback.company_feedback"),
                  active: pathname.includes("feedbacks/company"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/site`,
                  label: t("feedback.site_feedback"),
                  active: pathname.includes("feedbacks/site"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/guard`,
                  label: t("feedback.guard_feedback"),
                  active: pathname.includes("feedbacks/guard"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(adminMastersMenu
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("masters.masters"),
              active:
                pathname.includes("incident-reports/types"),
              icon: <Layers className="size-5" />,
              submenus: [
                ...(adminIncidentTypeList
                  ? [
                    {
                      href: `/${lng}/${webUser}/incident-reports/types`,
                      label: t("incident_type.types"),
                      active: pathname.includes("incident-reports/types"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(adminCmsList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/cms`,
              label: t("cms.cms"),
              active: pathname.includes("/cms"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    // For company and supervisor
    ...(cmpLeavePolicyList || cmpLeaveList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("leave_management.leave_management") || "Leave Management",
              active:
                pathname.includes("/leave-policy") ||
                (pathname.includes("/leave") && !pathname.includes("/leave-setting")),
              icon: <LeavePolicyIcon className="size-5" />,
              badgeCount: cmpLeaveList ? pendingLeaveRequests : undefined,
              submenus: [
                ...(cmpLeavePolicyList
                  ? [
                    {
                      href: `/${lng}/${webUser}/leave-policy/list`,
                      label: t("leavePolicy.leave_policy"),
                      active:
                        pathname.includes("/leave-policy/list") ||
                        pathname.includes("/leave-policy/add") ||
                        pathname.includes("/leave-policy/view"),
                    },
                  ]
                  : []),
                ...(cmpLeaveList
                  ? [
                    {
                      href: `/${lng}/${webUser}/leave`,
                      label: t("leave.leave"),
                      active:
                        pathname.includes("/leave") &&
                        !pathname.includes("/leave-policy/list") &&
                        !pathname.includes("/leave-policy/add") &&
                        !pathname.includes("/leave-policy/view") &&
                        !pathname.includes("/leave-setting"),
                      badgeCount: pendingLeaveRequests,
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpSiteList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpSiteManagementList ? `${webUser}/site/list` : `${webUser}/site-supervisor/list`,
              label: t("site.sites"),
              active:
                pathname.includes("site/list") ||
                pathname.includes("site/add") ||
                pathname.includes("site/edit") ||
                pathname.includes("site/view") ||
                pathname.includes("site-supervisor/list") ||
                pathname.includes("site-supervisor/add") ||
                pathname.includes("site-supervisor/edit") ||
                pathname.includes("site-supervisor/view"),
              icon: <SitesIcon className="size-5" />,
              submenus: [
                ...(cmpSiteManagementList
                  ? [
                    {
                      href: `/${lng}/${webUser}/site/list`,
                      label: t("site.site_management"),
                      active:
                        pathname.includes("site/list") ||
                        pathname.includes("site/add") ||
                        pathname.includes("site/edit") ||
                        pathname.includes("site/view"),
                    },
                  ]
                  : []),
                ...(cmpSiteSupervisorList
                  ? [
                    {
                      href: `/${lng}/${webUser}/site-supervisor/list`,
                      label: t("site.site_supervisor"),
                      active:
                        pathname.includes("site-supervisor/list") ||
                        pathname.includes("site-supervisor/add") ||
                        pathname.includes("site-supervisor/edit") ||
                        pathname.includes("site-supervisor/view"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpGuardTypeList || cmpGuardList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("guard_module.guard"),
              active:
                pathname.includes("guard-type") ||
                pathname.includes("guard/list") ||
                pathname.includes("guard/add") ||
                pathname.includes("guard/edit") ||
                pathname.includes("guard/view"),
              icon: <GuardIcon className="size-5" />,
              submenus: [
                ...(cmpGuardTypeList
                  ? [
                    {
                      href: `/${lng}/${webUser}/guard-type`,
                      label: t("guard_type_module.guard_type"),
                      active: pathname.includes("guard-type"),
                    },
                  ]
                  : []),
                ...(cmpGuardList
                  ? [
                    {
                      href: `/${lng}/${webUser}/guard/list`,
                      label: t("guard_module.guard"),
                      active:
                        pathname.includes("guard/list") ||
                        pathname.includes("guard/add") ||
                        pathname.includes("guard/edit") ||
                        pathname.includes("guard/view"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpSchedulingList || cmpShiftingList || cmpInstructionList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("scheduling.scheduling"),
              active:
                pathname.includes("scheduling") ||
                pathname.includes("shifting") ||
                pathname.includes("instruction"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: [
                ...(cmpShiftingList
                  ? [
                    {
                      href: `/${lng}/${webUser}/shifting`,
                      label: t("shifting.shifting"),
                      active: pathname.includes("shifting"),
                    },
                  ]
                  : []),
                ...(cmpInstructionList
                  ? [
                    {
                      href: `/${lng}/${webUser}/instruction`,
                      label: t("instruction.instruction"),
                      active: pathname.includes("instruction"),
                    },
                  ]
                  : []),
                ...(cmpSchedulingList
                  ? [
                    {
                      href: `/${lng}/${webUser}/scheduling`,
                      label: t("scheduling.scheduling_list"),
                      active:
                        pathname.includes("/scheduling") &&
                        !pathname.includes("employee-availability"),
                    },
                    ...(cmpEmployeeAvailabilityList
                      ? [
                        {
                          href: `/${lng}/${webUser}/scheduling/employee-availability`,
                          label: t("dashboard.workforce_availability"),
                          active: pathname.includes("employee-availability"),
                        },
                      ]
                      : []),
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpPayrollList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/payroll/list`,
              label: t("payroll.payroll"),
              active:
                pathname.includes("payroll/list") ||
                pathname.includes("payroll/edit") ||
                pathname.includes("payroll/payslip") ||
                pathname.includes("payroll/run") ||
                pathname.includes("payroll/salary-history"),
              icon: <PayrollIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpPenaltyList || cmpPenaltyOptionList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpPenaltyList
                ? `${webUser}/penalties/list`
                : `${webUser}/penalty-options`,
              label: t("penalty.penalties") || "Penalties",
              active:
                pathname.includes("penalties") || pathname.includes("penalty-options"),
              icon: <Banknote className="size-5" />,
              badgeCount: pendingPenaltiesMenuCount,
              submenus: [
                ...(cmpPenaltyList
                  ? [
                    {
                      href: `/${lng}/${webUser}/penalties/list`,
                      label: t("penalty.penalties") || "Penalties",
                      active:
                        pathname.includes("penalties/list") ||
                        pathname.includes("penalties/details"),
                    },
                  ]
                  : []),
                ...(cmpPenaltyOptionList
                  ? [
                    {
                      href: `/${lng}/${webUser}/penalty-options`,
                      label: t("penalty_option.options") || "Penalty Options",
                      active: pathname.includes("penalty-options"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpAssetList || cmpAssetCategoryList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpAssetCategoryList ? `${webUser}/assets/categories` : `${webUser}/assets/list`,
              label: t("asset.assets") || "Assets",
              active: pathname.includes("assets"),
              icon: <Package className="size-5" />,
              submenus: [
                ...(cmpAssetCategoryList
                  ? [
                    {
                      href: `/${lng}/${webUser}/assets/categories`,
                      label: t("asset_category.categories") || "Categories",
                      active: pathname.includes("assets/categories"),
                    },
                  ]
                  : []),
                ...(cmpAssetList
                  ? [
                    {
                      href: `/${lng}/${webUser}/assets/list`,
                      label: t("asset.assets") || "Assets",
                      active: pathname.includes("assets/list") || pathname.includes("assets/details"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    // ...(cmpTaskList
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: `${webUser}/task`,
    //           label: t("task.task"),
    //           active: pathname.includes("/task") && !pathname.includes("/guard-task"),
    //           icon: <ListTodo className="size-5" />,
    //           submenus: [],
    //         },
    //       ],
    //     },
    //   ]
    //   : []),

    ...(cmpIncidentReportList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("incident_report.incident_reports"),
              active:
                pathname.includes("incident-reports/site-management") ||
                pathname.includes("incident-reports/site-supervisor") ||
                pathname.includes("incident-reports/site") ||
                pathname.includes("incident-reports/guard"),
              icon: <FileWarning className="size-5" />,
              badgeCount: pendingIncidentReportsMenuCount,
              submenus: [
                {
                  href: `/${lng}/${webUser}/incident-reports/guard`,
                  label: t("guard_module.guard") || "Employee",
                  active: pathname.includes("incident-reports/guard"),
                  badgeCount: pendingGuardIncidentReports,
                },
                {
                  href: `/${lng}/${webUser}/incident-reports/site-management`,
                  label: t("site.site_management") || "Site Management",
                  active: pathname.includes("incident-reports/site-management"),
                  badgeCount: pendingSiteManagementIncidentReports,
                },
                {
                  href: `/${lng}/${webUser}/incident-reports/site-supervisor`,
                  label: t("site.site_supervisor") || "Site Supervisor",
                  active: pathname.includes("incident-reports/site-supervisor"),
                  badgeCount: pendingSiteSupervisorIncidentReports,
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpDeliveryList || cmpDeliveryTypeList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("delivery.menu"),
              active: pathname.includes("/delivery"),
              icon: <Package className="size-5" />,
              submenus: [
                ...(cmpDeliveryList
                  ? [
                    {
                      href: `/${lng}/${webUser}/delivery`,
                      label: t("delivery.menu"),
                      active: pathname.includes("/delivery") && !pathname.includes("/delivery/types"),
                    },
                  ]
                  : []),
                ...(cmpDeliveryTypeList
                  ? [
                    {
                      href: `/${lng}/${webUser}/delivery/types`,
                      label: t("delivery.types"),
                      active: pathname.includes("/delivery/types"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpVisitorList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/visitor`,
              label: t("visitor.visitor"),
              active: pathname.includes("visitor"),
              icon: <VisitorsIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpAttendanceMenu
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("attendance.attendance"),
              active:
                (pathname.includes("attendance") && !pathname.includes("attendance-days-setting")) ||
                pathname.includes("attendance-approval") ||
                pathname.includes("manual-entry"),
              icon: <AttendanceIcon className="size-5" />,
              badgeCount: pendingAttendanceMenuCount,
              submenus: [
                ...(cmpAttendanceList
                  ? [
                    {
                      href: `/${lng}/${webUser}/attendance`,
                      label: t("attendance.attendance"),
                      active:
                        pathname.includes("attendance") &&
                        !pathname.includes("attendance-days-setting") &&
                        !pathname.includes("attendance-approval") &&
                        !pathname.includes("manual-entry"),
                    },
                  ]
                  : []),
                ...(cmpAttendanceApprovalList
                  ? [
                    {
                      href: `/${lng}/${webUser}/attendance-approval`,
                      label: t("attendance.approval_list"),
                      active: pathname.includes("attendance-approval"),
                      badgeCount: pendingAttendanceApprovals,
                    },
                  ]
                  : []),
                ...(cmpManualEntryList
                  ? [
                    {
                      href: `/${lng}/${webUser}/manual-entry`,
                      label: t("attendance.manual_entry_list"),
                      active: pathname.includes("manual-entry"),
                      badgeCount: pendingManualEntries,
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpMissedSelfieList &&
      [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType)
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/selfie-reminders/missed?tab=missed`,
              label: t("selfie_reminder.missed_selfie_actions"),
              active: pathname.includes("selfie-reminders"),
              icon: <Camera className="size-5" />,
              badgeCount: pendingMissedSelfieActions,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpPeerVerificationList &&
      [UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType)
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/peer-verifications`,
              label: t("peer_verification.menu"),
              active: pathname.includes("peer-verifications"),
              icon: <UserCheck className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpTaskList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/task`,
              label: t("task.task"),
              active:
                pathname.includes("/task") || pathname.includes("task-details"),
              icon: <ListTodo className="size-5" />,
              badgeCount: pendingTasksMenuCount,
              submenus: cmpPenaltyList
                ? [
                    {
                      href: `/${lng}/${webUser}/task`,
                      label: t("task.task_list") || "Task List",
                      active:
                        (pathname.includes("/task") ||
                          pathname.includes("task-details")) &&
                        !pathname.includes("/task/penalties"),
                    },
                    {
                      href: `/${lng}/${webUser}/task/penalties`,
                      label: t("penalty.task_penalties") || "Task Penalties",
                      active: pathname.includes("/task/penalties"),
                    },
                  ]
                : [],
            },
          ],
        },
      ]
      : []),

    ...(cmpComplainList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("complain.complain"),
              active:
                pathname.includes("complain/site") ||
                pathname.includes("complain/guard") ||
                pathname.includes("complain/details"),
              icon: <SchedulingIcon className="size-5" />,
              badgeCount: pendingComplaintsMenuCount,
              submenus: [
                {
                  href: `/${lng}/${webUser}/complain/guard`,
                  label: t("complain.guard_complain"),
                  active: pathname.includes("complain/guard"),
                  badgeCount: pendingEmployeeComplaints,
                },
                {
                  href: `/${lng}/${webUser}/complain/site-management`,
                  label: t("site.site_management") || t("complain.site_complain"),
                  active: pathname.includes("complain/site-management"),
                  badgeCount: pendingSiteManagementComplaints,
                },
                {
                  href: `/${lng}/${webUser}/complain/site-supervisor`,
                  label: t("site.site_supervisor") || "Site Supervisor",
                  active: pathname.includes("complain/site-supervisor"),
                  badgeCount: pendingSiteSupervisorComplaints,
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpSosList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/sos`,
              label: t("sos.sos"),
              active: pathname.includes("/sos"),
              icon: <Siren className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),
    ...([UserType.COMPANY, UserType.COMPANY_ROLE].includes(adminData.userType)
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/inbox`,
              label: t("inbox.title") || "Chat",
              active: pathname.includes("/inbox"),
              icon: <MessageSquare className="size-5" />,
              badgeCount: pendingChatUnread,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminSettingList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/admin-setting`,
              label: t("general_module.common_setting"),
              active: pathname.includes("/admin-setting"),
              icon: <SettingsIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpNotesList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("notes.notes_list") || "Notes",
              active: pathname.includes("notes"),
              icon: <NotebookTabs className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/notes/company`,
                  label: t("company_module.company") || "Company",
                  active: pathname.includes("notes/company"),
                },
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("employee_list_notes"))
                  ?[
                    {
                      href: `/${lng}/${webUser}/notes/site`,
                      label: t("site.site_management") || "Site Management",
                      active:
                        pathname.includes("notes/site") &&
                        !pathname.includes("notes/site-supervisor"),
                    },
                    {
                      href: `/${lng}/${webUser}/notes/site-supervisor`,
                      label: t("site.site_supervisor") || "Site Supervisor",
                      active: pathname.includes("notes/site-supervisor"),
                    },
                    {
                      href: `/${lng}/${webUser}/notes/guard`,
                      label: t("guard_module.guard") || "Employee",
                      active: pathname.includes("notes/guard"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpProfileRequestList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/profile-update-requests`,
              label: t("profile_request.profile_update_requests"),
              active: pathname.includes("profile-update-requests"),
              icon: <GuardIcon className="size-5" />,
              badgeCount: pendingProfileRequests,
              submenus: [],
            },
          ],
        },
      ]
      : []),
    ...(cmpEmployeeActivationRequestList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("employee_activation_request.employee_activation_requests"),
              active: pathname.includes("employee-activation-requests"),
              icon: <GuardIcon className="size-5" />,
              badgeCount: pendingAccountDeleteRequests,
              submenus: [
                {
                  href: `/${lng}/${webUser}/employee-activation-requests?requesterUserType=${UserType.GUARD}`,
                  label: t("guard_module.guard") || "Employee",
                  active:
                    pathname.includes("employee-activation-requests") &&
                    searchParams?.get("requesterUserType") === String(UserType.GUARD),
                  badgeCount: pendingAccountDeleteRequestsEmployee,
                },
                {
                  href: `/${lng}/${webUser}/employee-activation-requests?requesterUserType=${UserType.SITE_MANAGEMENT}`,
                  label: t("site.site_management") || "Site Management",
                  active:
                    pathname.includes("employee-activation-requests") &&
                    searchParams?.get("requesterUserType") ===
                      String(UserType.SITE_MANAGEMENT),
                  badgeCount: pendingAccountDeleteRequestsSiteManagement,
                },
                {
                  href: `/${lng}/${webUser}/employee-activation-requests?requesterUserType=${UserType.SITE_SUPERVISOR}`,
                  label: t("site.site_supervisor") || "Site Supervisor",
                  active:
                    pathname.includes("employee-activation-requests") &&
                    searchParams?.get("requesterUserType") ===
                      String(UserType.SITE_SUPERVISOR),
                  badgeCount: pendingAccountDeleteRequestsSiteSupervisor,
                },
                // Company Role self-delete is Company-only — hide this tab for Company Role actors
                ...([UserType.COMPANY].includes(adminData.userType)
                  ? [
                      {
                        href: `/${lng}/${webUser}/employee-activation-requests?requesterUserType=${UserType.COMPANY_ROLE}`,
                        label: t("role.company_role"),
                        active:
                          pathname.includes("employee-activation-requests") &&
                          searchParams?.get("requesterUserType") ===
                            String(UserType.COMPANY_ROLE),
                        badgeCount: pendingAccountDeleteRequestsCompanyRole,
                      },
                    ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),
    ...(cmpRolePermissionList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("role.role_permission"),
              active:
                pathname.includes("role/list") ||
                pathname.includes("role/add") ||
                pathname.includes("role/edit") ||
                pathname.includes("supervisor/list"),
              icon: <RolePermissionIcon className="size-5" />,
              submenus: [
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                    permissions.includes("supervisor_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/supervisor/list`,
                      label: t("role.supervisor_list"),
                      active: pathname.includes("supervisor/list"),
                    },
                  ]
                  : []),
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                    permissions.includes("supervisor_role_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/role/list`,
                      label: t("role.role_list"),
                      active:
                        pathname.includes("role/list") ||
                        pathname.includes("role/add") ||
                        pathname.includes("role/edit"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpSupportTicketList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.support_ticket"),
              active:
                pathname.includes("support-ticket/admin") ||
                pathname.includes("support-ticket/guard") ||
                pathname.includes("support-ticket/chat") ||
                pathname.includes("support-ticket/site"),
              icon: <SupportTicketIcon className="size-5" />,
              badgeCount: cmpSupportTicketManaged ? pendingSupportTicketsMenuCount : undefined,
              submenus: [
                ...(cmpSupportTicketAdmin
                  ? [
                      {
                        href: `/${lng}/${webUser}/support-ticket/admin`,
                        label: t("general_module.admin"),
                        active:
                          pathname.includes("support-ticket/admin") ||
                          (pathname.includes("support-ticket/chat") && ticketType === "admin"),
                      },
                    ]
                  : []),
                ...(cmpSupportTicketManaged
                  ? [
                      {
                        href: `/${lng}/${webUser}/support-ticket/guard`,
                        label: t("general_module.guard"),
                        active:
                          pathname.includes("support-ticket/guard") ||
                          (pathname.includes("support-ticket/chat") && ticketType === "guard"),
                        badgeCount: pendingEmployeeSupportTickets,
                      },
                      {
                        href: `/${lng}/${webUser}/support-ticket/site-management`,
                        label: t("site.site_management") || "Site Management",
                        active:
                          pathname.includes("/support-ticket/site-management") ||
                          (pathname.includes("support-ticket/chat") &&
                            (ticketType === "site-management" || ticketType === "site")),
                        badgeCount: pendingSiteManagementSupportTickets,
                      },
                      {
                        href: `/${lng}/${webUser}/support-ticket/site-supervisor`,
                        label: t("site.site_supervisor") || "Site Supervisor",
                        active:
                          pathname.includes("/support-ticket/site-supervisor") ||
                          (pathname.includes("support-ticket/chat") &&
                            ticketType === "site-supervisor"),
                        badgeCount: pendingSiteSupervisorSupportTickets,
                      },
                    ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),
    ...(cmpCMSList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/cms`,
              label: t("cms.cms"),
              active: pathname.includes("/cms"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpNewsList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpNewsManagementList ? "" : `${webUser}/news/assign`,
              label: t("news.news"),
              active: pathname.includes("/news"),
              icon: <Newspaper className="size-5" />,
              submenus: cmpNewsManagementList
                ? [
                  {
                    href: `/${lng}/${webUser}/news/create`,
                    label: t("news.create_news") || "Create News",
                    active: pathname.includes("/news/create"),
                  },
                  {
                    href: `/${lng}/${webUser}/news/assign`,
                    label: t("news.assign_news") || "My News",
                    active: pathname.includes("/news/assign"),
                  },
                ]
                : [],
            },
          ],
        },
      ]
      : []),

    ...(cmpAnnouncementList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpAnnouncementManagementList ? "" : `${webUser}/announcement/assign`,
              label: t("announcement.announcement"),
              active: pathname.includes("/announcement"),
              icon: <Megaphone className="size-5" />,
              submenus: cmpAnnouncementManagementList
                ? [
                  {
                    href: `/${lng}/${webUser}/announcement/create`,
                    label: t("announcement.create_announcement") || "Create Announcement",
                    active: pathname.includes("/announcement/create"),
                  },
                  {
                    href: `/${lng}/${webUser}/announcement/assign`,
                    label: t("announcement.assign_announcement") || "My Announcement",
                    active: pathname.includes("/announcement/assign"),
                  },
                ]
                : [],
            },
          ],
        },
      ]
      : []),

    ...(cmpPolicyList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpPolicyManagementList ? "" : `${webUser}/policy/assign`,
              label: t("policy.policy") || "Policy",
              active: pathname.includes("/policy"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: cmpPolicyManagementList
                ? [
                  {
                    href: `/${lng}/${webUser}/policy/create`,
                    label: t("policy.create_policy") || "Create Policy",
                    active: pathname.includes("/policy/create"),
                  },
                  {
                    href: `/${lng}/${webUser}/policy/assign`,
                    label: t("policy.assign_policy") || "My Policy",
                    active: pathname.includes("/policy/assign"),
                  },
                ]
                : [],
            },
          ],
        },
      ]
      : []),

    ...(cmpSendNotificationList || cmpSendEmailList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("communications.communications"),
              active:
                pathname.includes("/send-notification") ||
                pathname.includes("/send-email"),
              icon: <MessageSquare className="size-5" />,
              submenus: [
                ...(cmpSendNotificationList
                  ? [
                    {
                      href: `/${lng}/${webUser}/send-notification`,
                      label: t("send_notification.send_notification"),
                      active: pathname.includes("/send-notification"),
                    },
                  ]
                  : []),
                ...(cmpSendEmailList
                  ? [
                    {
                      href: `/${lng}/${webUser}/send-email`,
                      label: t("send_email.send_email"),
                      active: pathname.includes("/send-email"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpSettingList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.settings"),
              active:
                pathname.includes("settings/holiday-setting") ||
                // pathname.includes("settings/availability-setting") || // temporarily disabled
                pathname.includes("settings/attendance-days-setting") ||
                pathname.includes("settings/selfie-reminder-setting") ||
                pathname.includes("settings/grace-configuration"),
              icon: <SettingsIcon className="size-5" />,
              submenus: [
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                    permissions.includes("common_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/common-setting`,
                      label: t("general_module.common_setting"),
                      active: pathname.includes("/settings/common-setting"),
                    },
                  ]
                  : []),
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                    permissions.includes("selfie_reminder_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/selfie-reminder-setting`,
                      label: t("general_module.selfie_reminder_setting"),
                      active: pathname.includes("/settings/selfie-reminder-setting"),
                    },
                  ]
                  : []),
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                    permissions.includes("holiday_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/holiday-setting`,
                      label: t("general_module.holiday_setting"),
                      active: pathname.includes("settings/holiday-setting"),
                    },
                  ]
                  : []),
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                    permissions.includes("grace_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/grace-configuration`,
                      label: t("general_module.grace_configuration") || "Attendance Grace Settings",
                      active: pathname.includes("/settings/grace-configuration"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    // For sites
    ...(adminData?.userType === UserType.SITE_MANAGEMENT
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/guard/list`,
              label: t("guard_module.guard"),
              active: pathname.includes("guard/list") || pathname.includes("guard/view"),
              icon: <GuardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/site-supervisor/list`,
              label: t("site.site_supervisor"),
              active:
                pathname.includes("site-supervisor/list") || pathname.includes("site-supervisor/view"),
              icon: <SitesIcon className="size-5" />,
              submenus: [],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("scheduling.scheduling"),
              active:
                pathname.includes("scheduling") ||
                pathname.includes("shifting") ||
                pathname.includes("instruction"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/shifting`,
                  label: t("shifting.shifting"),
                  active: pathname.includes("shifting"),
                },
                {
                  href: `/${lng}/${webUser}/instruction`,
                  label: t("instruction.instruction"),
                  active: pathname.includes("instruction"),
                },
                {
                  href: `/${lng}/${webUser}/scheduling`,
                  label: t("scheduling.scheduling_list"),
                  active:
                    pathname.includes("/scheduling") &&
                    !pathname.includes("employee-availability"),
                },
              ],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/leave`,
              label: t("leave.leave"),
              active:
                pathname.includes("/leave") &&
                !pathname.includes("/leave-policy/list") &&
                !pathname.includes("/leave-policy/add") &&
                !pathname.includes("/leave-policy/view") &&
                !pathname.includes("/leave-setting"),
              icon: <LeaveIcon className="size-5" />,
              badgeCount: pendingLeaveRequests,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("attendance.attendance"),
              active:
                pathname.includes("attendance") ||
                pathname.includes("attendance-approval") ||
                pathname.includes("manual-entry"),
              icon: <AttendanceIcon className="size-5" />,
              badgeCount: pendingAttendanceMenuCount,
              submenus: [
                {
                  href: `/${lng}/${webUser}/attendance`,
                  label: t("attendance.attendance"),
                  active:
                    pathname.includes("attendance") &&
                    !pathname.includes("attendance-approval") &&
                    !pathname.includes("manual-entry"),
                },
                {
                  href: `/${lng}/${webUser}/attendance-approval`,
                  label: t("attendance.approval_list"),
                  active: pathname.includes("attendance-approval"),
                  badgeCount: pendingAttendanceApprovals,
                },
                {
                  href: `/${lng}/${webUser}/manual-entry`,
                  label: t("attendance.manual_entry_list"),
                  active: pathname.includes("manual-entry"),
                  badgeCount: pendingManualEntries,
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/peer-verifications`,
              label: t("peer_verification.menu"),
              active: pathname.includes("peer-verifications"),
              icon: <UserCheck className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/selfie-reminders/missed?tab=missed`,
              label: t("selfie_reminder.missed_selfie_actions"),
              active: pathname.includes("selfie-reminders"),
              icon: <Camera className="size-5" />,
              badgeCount: pendingMissedSelfieActions,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/penalties/list`,
              label: t("penalty.penalties") || "Penalties",
              active: pathname.includes("penalties"),
              icon: <Banknote className="size-5" />,
              badgeCount: pendingPenaltiesMenuCount,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/assets/list`,
              label: t("asset.assets") || "Assets",
              active: pathname.includes("assets"),
              icon: <Package className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/task`,
              label: t("task.task"),
              active:
                pathname.includes("/task-detail") ||
                pathname.includes("/guard-task") ||
                pathname.includes("/task") ||
                pathname.includes("task-details"),
              icon: <TaskIcon className="size-5" />,
              badgeCount: pendingTasksMenuCount,
              submenus: [
                {
                  href: `/${lng}/${webUser}/task`,
                  label: t("task.task_list") || "Task List",
                  active:
                    (pathname.includes("/task") ||
                      pathname.includes("task-details") ||
                      pathname.includes("/guard-task") ||
                      pathname.includes("/task-detail")) &&
                    !pathname.includes("/task/penalties"),
                },
                {
                  href: `/${lng}/${webUser}/task/penalties`,
                  label: t("penalty.task_penalties") || "Task Penalties",
                  active: pathname.includes("/task/penalties"),
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/visitor`,
              label: t("visitor.visitor"),
              active: pathname.includes("visitor"),
              icon: <VisitorsIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("incident_report.incident_reports"),
              active:
                pathname.includes("incident-reports") &&
                !pathname.includes("incident-reports/types"),
              icon: <FileWarning className="size-5" />,
              badgeCount: pendingIncidentReportsMenuCount,
              submenus: [
                {
                  href: `/${lng}/${webUser}/incident-reports/guard`,
                  label: t("guard_module.guard") || "Employee",
                  active: pathname.includes("incident-reports/guard"),
                  badgeCount: pendingGuardIncidentReports,
                },
                {
                  href: `/${lng}/${webUser}/incident-reports`,
                  label: t("site.site_management") || "Site Management",
                  active:
                    pathname.includes("incident-reports/site-management") ||
                    (pathname.includes("incident-reports") &&
                      !pathname.includes("incident-reports/guard") &&
                      !pathname.includes("incident-reports/site-supervisor") &&
                      !pathname.includes("incident-reports/types") &&
                      !pathname.includes("incident-reports/site")),
                  badgeCount: pendingSiteManagementIncidentReports,
                },
                {
                  href: `/${lng}/${webUser}/incident-reports/site-supervisor`,
                  label: t("site.site_supervisor") || "Site Supervisor",
                  active: pathname.includes("incident-reports/site-supervisor"),
                  badgeCount: pendingSiteSupervisorIncidentReports,
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/delivery`,
              label: t("delivery.menu"),
              active: pathname.includes("/delivery"),
              icon: <Package className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("complain.complain"),
              active:
                pathname.includes("/complain") &&
                !pathname.includes("/complain/details"),
              icon: <SchedulingIcon className="size-5" />,
              badgeCount: pendingComplaintsMenuCount,
              submenus: [
                {
                  href: `/${lng}/${webUser}/complain/site`,
                  label: t("site.site_management") || t("complain.site_complain"),
                  active:
                    pathname.includes("/complain/site") &&
                    !pathname.includes("/complain/site-supervisor") &&
                    !pathname.includes("/complain/site-management"),
                  badgeCount: pendingSiteManagementComplaints,
                },
                {
                  href: `/${lng}/${webUser}/complain/site-supervisor`,
                  label: t("site.site_supervisor") || "Site Supervisor",
                  active: pathname.includes("/complain/site-supervisor"),
                  badgeCount: pendingSiteSupervisorComplaints,
                },
                {
                  href: `/${lng}/${webUser}/complain/guard`,
                  label: t("guard_module.guard") || t("complain.guard_complain"),
                  active: pathname.includes("/complain/guard"),
                  badgeCount: pendingEmployeeComplaints,
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/sos`,
              label: t("sos.sos"),
              active: pathname.includes("/sos"),
              icon: <Siren className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("notes.notes_list") || "Notes",
              active: pathname.includes("notes"),
              icon: <NotebookTabs className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/notes/site`,
                  label: t("site.site_management") || "Site Management",
                  active:
                    pathname.includes("notes/site") &&
                    !pathname.includes("notes/site-supervisor"),
                },
                {
                  href: `/${lng}/${webUser}/notes/site-supervisor`,
                  label: t("site.site_supervisor") || "Site Supervisor",
                  active: pathname.includes("notes/site-supervisor"),
                },
                {
                  href: `/${lng}/${webUser}/notes/guard`,
                  label: t("guard_module.guard") || "Employee",
                  active: pathname.includes("notes/guard"),
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/profile-update-requests`,
              label: t("profile_request.profile_update_requests"),
              active: pathname.includes("profile-update-requests"),
              icon: <GuardIcon className="size-5" />,
              badgeCount: pendingProfileRequests,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.support_ticket"),
              active:
                pathname.includes("support-ticket/company") ||
                pathname.includes("support-ticket/guards") ||
                pathname.includes("support-ticket/site-supervisor") ||
                pathname.includes("support-ticket/chat"),
              icon: <SupportTicketIcon className="size-5" />,
              badgeCount:
                pendingSiteManagementSupportTickets +
                pendingSiteSupervisorSupportTickets +
                pendingEmployeeSupportTickets,
              submenus: [
                {
                  href: `/${lng}/${webUser}/support-ticket/company`,
                  label: t("site.site_management") || "Site Management",
                  active:
                    pathname.includes("support-ticket/company") ||
                    (pathname.includes("support-ticket/chat") && ticketType === "company"),
                  badgeCount: pendingSiteManagementSupportTickets,
                },
                {
                  href: `/${lng}/${webUser}/support-ticket/site-supervisor`,
                  label: t("site.site_supervisor") || "Site Supervisor",
                  active:
                    pathname.includes("support-ticket/site-supervisor") ||
                    (pathname.includes("support-ticket/chat") &&
                      ticketType === "site-supervisor"),
                  badgeCount: pendingSiteSupervisorSupportTickets,
                },
                {
                  href: `/${lng}/${webUser}/support-ticket/guards`,
                  label: t("guard_module.guard") || "Employee",
                  active:
                    pathname.includes("support-ticket/guards") ||
                    (pathname.includes("support-ticket/chat") && ticketType === "guard"),
                  badgeCount: pendingEmployeeSupportTickets,
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/inbox`,
              label: t("inbox.title") || "Chat",
              active: pathname.includes("/inbox"),
              icon: <MessageSquare className="size-5" />,
              badgeCount: pendingChatUnread,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/news`,
              label: t("news.news"),
              active: pathname.includes("/news"),
              icon: <Newspaper className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/announcement`,
              label: t("announcement.announcement"),
              active: pathname.includes("/announcement"),
              icon: <Megaphone className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/policy`,
              label: t("policy.policy") || "Policy",
              active: pathname.includes("/policy"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    // Site Supervisor self-service (own leave + own attendance)
    ...(adminData?.userType === UserType.SITE_SUPERVISOR
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/leave`,
              label: t("leave.leave"),
              active:
                pathname.includes("/leave") &&
                !pathname.includes("/leave-policy/list") &&
                !pathname.includes("/leave-policy/add") &&
                !pathname.includes("/leave-policy/view") &&
                !pathname.includes("/leave-setting"),
              icon: <LeaveIcon className="size-5" />,
              badgeCount: pendingLeaveRequests,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("attendance.attendance"),
              active:
                pathname.includes("attendance") ||
                pathname.includes("attendance-approval"),
              icon: <AttendanceIcon className="size-5" />,
              badgeCount: pendingAttendanceMenuCount,
              submenus: [
                {
                  href: `/${lng}/${webUser}/attendance`,
                  label: t("attendance.attendance"),
                  active:
                    pathname.includes("attendance") &&
                    !pathname.includes("attendance-approval") &&
                    !pathname.includes("manual-entry"),
                },
                {
                  href: `/${lng}/${webUser}/attendance-approval`,
                  label: t("attendance.approval_list"),
                  active: pathname.includes("attendance-approval"),
                  badgeCount: pendingAttendanceApprovals,
                },
              ],
            },
          ],
        },
      ]
      : []),
  ];
}
