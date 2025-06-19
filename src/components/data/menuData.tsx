import { authStore } from "@/context/AuthProvider";
import permissionProvider from "@/context/PermissionProvider";
import { useTranslation } from "@/i18n/client";
import { useParams, useSearchParams } from "next/navigation";
import DashboardIcon from "../icons/sidebar/DashboardIcon";
import GuardTypeIcon from "../icons/sidebar/GuardTypeIcon";
import GuardIcon from "../icons/sidebar/GuardIcon";
import SitesIcon from "../icons/sidebar/SitesIcon";
import ShiftingIcon from "../icons/sidebar/ShiftingIcon";
import InstructionIcon from "../icons/sidebar/InstructionIcon";
import SchedulingIcon from "../icons/sidebar/SchedulingIcon";
import LeavePolicyIcon from "../icons/sidebar/LeavePolicyIcon";
import SettingsIcon from "../icons/sidebar/SettingsIcon";
import VisitorsIcon from "../icons/sidebar/VisitorsIcon";
import AttendanceIcon from "../icons/sidebar/AttendanceIcon";
import { ticketDetails } from "@/actions/supportTicketAction";
import { useMemo } from "react";
import { useQuery } from "react-query";
import { UserType } from "@/actions/clientCommon";
import LeaveIcon from "../icons/sidebar/LeaveIcon";
import PayrollIcon from "../icons/sidebar/PayrollIcon";
import TaskIcon from "../icons/sidebar/TaskIcon";
import SupportTicketIcon from "../icons/sidebar/SupportTicketIcon";
import RolePermissionIcon from "../icons/sidebar/RolePermissionIcon";

type Submenu = {
  href: string;
  label: string;
  active: boolean;
  nestedSubMenu?: Submenu[];
};

type Menu = {
  href: string;
  label: string;
  active: boolean;
  icon: JSX.Element;
  submenus: Submenu[];
};

type Group = {
  groupLabel: string;
  menus: Menu[];
};

export function useMenuList(pathname: string): Group[] {
  const { admin, permissions, roleStatus } = permissionProvider();
  const { adminData } = authStore();
  const hasSubAdmin = admin == 1;

  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  const searchParams = useSearchParams() as { get: (key: string) => string | null };
  const ticketId: any = searchParams.get("id")
  const { data: userData } = useQuery(
    useMemo(() => ["ticketDetails", ticketId], [ticketId]),
    async () => {
      const response = await ticketDetails(ticketId);
      return response?.data
    },
    {
      enabled: !!ticketId,
      refetchOnWindowFocus: false,
    },
  )

  return [
    {
      groupLabel: "",
      menus: [
        {
          href: "dashboard",
          label: t("general_module.dashboard"),
          active: pathname.includes("dashboard"),
          icon: <DashboardIcon className="size-5" />,
          submenus: []
        }
      ]
    },

    // For admin and subadmin
    ...(adminData?.userType === UserType.ADMIN || adminData?.userType === UserType.SUB_ADMIN
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "company",
              label: t("company_module.company"),
              active: pathname.includes("company"),
              icon: <InstructionIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "package",
              label: t("package.package"),
              active: pathname.includes("package"),
              icon: <DashboardIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("role.role_permission"),
              active: pathname.includes("role/list") || pathname.includes("role/add") || pathname.includes("role/edit") || pathname.includes("subadmin/list"),
              icon: <RolePermissionIcon className="size-5" />,
              submenus: [
                {
                  href: "/subadmin/list",
                  label: t("role.admin_list"),
                  active: pathname.includes("subadmin/list"),
                },
                {
                  href: "/role/list",
                  label: t("role.role_list"),
                  active: pathname.includes("role/list") || pathname.includes("role/add") || pathname.includes("role/edit"),
                },

              ],
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "support-ticket",
              label: t("general_module.support_ticket"),
              active: pathname.includes("support-ticket") || pathname.includes("support-ticket/chat"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: []
            }
          ]
        },
      ]
      : []),


    // For company and supervisor
    ...(adminData?.userType === UserType.COMPANY || adminData?.userType === UserType.SUPERVISOR
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "guard-type",
              label: t("guard_type_module.guard_type"),
              active: pathname.includes("guard-type"),
              icon: <GuardTypeIcon className="size-5" />,
              submenus: []
            }
          ]
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "guard/list",
              label: t("guard_module.guard"),
              active: pathname.includes("guard/list") || pathname.includes("guard/add") || pathname.includes("guard/edit"),
              icon: <GuardIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "site/list",
              label: t("site.sites"),
              active: pathname.includes("site/list") || pathname.includes("site/add") || pathname.includes("site/edit"),
              icon: <SitesIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "shifting",
              label: t("shifting.shifting"),
              active: pathname.includes("shifting"),
              icon: <ShiftingIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "instruction",
              label: t("instruction.instruction"),
              active: pathname.includes("instruction"),
              icon: <InstructionIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "scheduling",
              label: t("scheduling.scheduling"),
              active: pathname.includes("scheduling"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "leave-policy",
              label: t("leavePolicy.leave_policy"),
              active: pathname.includes("/leave-policy"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: []
            }
          ]
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "leave",
              label: t("leave.leave"),
              active: pathname.includes("/leave") && !pathname.includes("/leave-policy") && !pathname.includes("/leave-setting"),
              icon: <LeaveIcon className="size-5" />,
              submenus: []
            }
          ]
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "payroll/list",
              label: t("payroll.payroll"),
              active: pathname.includes("/payroll/list"),
              icon: <PayrollIcon className="size-5" />,
              submenus: []
            }
          ]
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "task/",
              label: t("task.task"),
              active: pathname.includes("/task"),
              icon: <TaskIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.settings"),
              active: pathname.includes("settings/holiday-setting") || pathname.includes("settings/availability-setting") || pathname.includes("settings/leave-setting"),
              icon: <SettingsIcon className="size-5" />,
              submenus: [
                {
                  href: "/settings/availability-setting",
                  label: t("general_module.availability_setting"),
                  active: pathname.includes("settings/availability-setting"),
                },
                {
                  href: "/settings/holiday-setting",
                  label: t("general_module.holiday_setting"),
                  active: pathname.includes("settings/holiday-setting"),
                },
                {
                  href: "/settings/leave-setting",
                  label: t("general_module.leave_setting"),
                  active: pathname.includes("/settings/leave-setting")
                },
              ],
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "visitor",
              label: t("visitor.visitor"),
              active: pathname.includes("visitor"),
              icon: <VisitorsIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "attendance",
              label: t("attendance.attendance"),
              active: pathname.includes("attendance"),
              icon: <AttendanceIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "complain",
              label: t("complain.complain"),
              active: pathname.includes("complain"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("role.role_permission"),
              active: pathname.includes("role/list") || pathname.includes("role/add") || pathname.includes("role/edit") || pathname.includes("supervisor/list"),
              icon: <RolePermissionIcon className="size-5" />,
              submenus: [
                {
                  href: "/supervisor/list",
                  label: t("role.supervisor_list"),
                  active: pathname.includes("supervisor/list"),
                },
                {
                  href: "/role/list",
                  label: t("role.role_list"),
                  active: pathname.includes("role/list") || pathname.includes("role/add") || pathname.includes("role/edit"),
                },


              ],
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.support_ticket"),
              active: pathname.includes("support-ticket/admin") || pathname.includes("support-ticket/guard") || pathname.includes("support-ticket/chat") || pathname.includes("support-ticket/site"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: [
                {
                  href: "/support-ticket/admin",
                  label: t("general_module.admin"),
                  active: pathname.includes("support-ticket/admin") || (pathname.includes("support-ticket/chat") && userData?.userType === UserType.COMPANY),
                },
                {
                  href: "/support-ticket/guard",
                  label: t("general_module.guard"),
                  active: pathname.includes("support-ticket/guard") || (pathname.includes("support-ticket/chat") && userData?.userType === UserType.GUARD),
                },
                {
                  href: "/support-ticket/site",
                  label: t("general_module.site"),
                  active: pathname.includes("/support-ticket/site") || (pathname.includes("support-ticket/chat") && userData?.userType === UserType.SITES)
                },
              ],
            }
          ]
        },

      ]
      : []),


    // For sites
    ...(adminData?.userType === UserType.SITES
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "guard/list",
              label: t("guard_module.guard"),
              active: pathname.includes("guard/list") || pathname.includes("guard/add") || pathname.includes("guard/edit"),
              icon: <GuardIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "attendance",
              label: t("attendance.attendance"),
              active: pathname.includes("attendance"),
              icon: <AttendanceIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "leave",
              label: t("leave.leave"),
              active: pathname.includes("/leave") && !pathname.includes("/leave-policy") && !pathname.includes("/leave-setting"),
              icon: <LeaveIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "visitor",
              label: t("visitor.visitor"),
              active: pathname.includes("visitor"),
              icon: <VisitorsIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "instruction",
              label: t("instruction.instruction"),
              active: pathname.includes("instruction"),
              icon: <InstructionIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "shifting",
              label: t("shifting.shifting"),
              active: pathname.includes("shifting"),
              icon: <ShiftingIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "scheduling",
              label: t("scheduling.scheduling"),
              active: pathname.includes("scheduling"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "complain",
              label: t("complain.complain"),
              active: pathname.includes("complain"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: []
            }
          ]
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.support_ticket"),
              active: pathname.includes("support-ticket/company") || pathname.includes("support-ticket/guards") || pathname.includes("support-ticket/chat"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: [
                {
                  href: "/support-ticket/company",
                  label: t("general_module.company"),
                  active: pathname.includes("company") || (pathname.includes("support-ticket/chat") && userData?.userType === UserType.SITES),
                },
                {
                  href: "/support-ticket/guards",
                  label: t("general_module.guard"),
                  active: pathname.includes("guards") || (pathname.includes("support-ticket/chat") && userData?.userType === UserType.GUARD),
                },
              ],
            }
          ]
        },

      ]
      : []),


  ];
}
