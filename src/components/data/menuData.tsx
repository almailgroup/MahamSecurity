import { authStore } from "@/context/AuthProvider";
import permissionProvider from "@/context/PermissionProvider";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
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

  const payoutPermissions =
    (permissions?.includes("pending_payout_list") ||
      permissions?.includes("accept_payout_list") ||
      permissions?.includes("reject_payout_list") ||
      !hasSubAdmin) &&
    roleStatus;

  const cmsPermissions =
    (permissions?.includes("doctor_cms_list") ||
      permissions?.includes("patient_cms_list") ||
      permissions?.includes("slider_list") ||
      !hasSubAdmin) &&
    roleStatus;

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
    ...(adminData?.userType === 1 || adminData?.userType === 2
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "company",
              label: t("company_module.company"),
              active: pathname.includes("company"),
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
              icon: <SitesIcon className="size-5" />,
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
              icon: <SettingsIcon className="size-5" />,
              submenus: []
            }
          ]
        },
      ]
      : []),


    ...(adminData?.userType === 3 || adminData?.userType === 4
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
              icon: <DashboardIcon className="size-5" />,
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
              icon: <DashboardIcon className="size-5" />,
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
              href: "",
              label: t("role.role_permission"),
              active: pathname.includes("role/list") || pathname.includes("role/add") || pathname.includes("role/edit") || pathname.includes("supervisor/list"),
              icon: <SitesIcon className="size-5" />,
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
              icon: <SettingsIcon className="size-5" />,
              submenus: [
                {
                  href: "/support-ticket/admin",
                  label: t("general_module.admin"),
                  active: pathname.includes("support-ticket/admin"),
                },
                {
                  href: "/support-ticket/guard",
                  label: t("general_module.guard"),
                  active: pathname.includes("support-ticket/guard"),
                },
                {
                  href: "/support-ticket/site",
                  label: t("general_module.site"),
                  active: pathname.includes("/support-ticket/site")
                },
              ],
            }
          ]
        },

      ]
      : []),

    ...(adminData?.userType === 8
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
              icon: <DashboardIcon className="size-5" />,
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
              href: "",
              label: t("general_module.support_ticket"),
              active: pathname.includes("support-ticket/company") || pathname.includes("support-ticket/guards") || pathname.includes("support-ticket/chat"),
              icon: <SettingsIcon className="size-5" />,
              submenus: [
                {
                  href: "/support-ticket/company",
                  label: t("general_module.company"),
                  active: pathname.includes("support-ticket/company"),
                },
                {
                  href: "/support-ticket/guards",
                  label: t("general_module.guard"),
                  active: pathname.includes("support-ticket/guards"),
                },
              ],
            }
          ]
        },
      ]
      : []),




    // ...(payoutPermissions
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: "",
    //           label: "Payout",
    //           active: pathname.split('/')[1] == 'payout',
    //           icon: HandCoins,
    //           submenus: [
    //             ...(permissions.includes("pending_payout_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/payout/pending-payout",
    //                   label: "Pending Payout",
    //                   active: pathname === "/payout/pending-payout"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("accept_payout_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/payout/accept-payout",
    //                   label: "Accept Payout",
    //                   active: pathname === "/payout/accept-payout"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("reject_payout_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/payout/reject-payout",
    //                   label: "Reject Payout",
    //                   active: pathname === "/payout/reject-payout"
    //                 },
    //               ]
    //               : []),
    //           ]
    //         }
    //       ]
    //     },
    //   ]
    //   : []),

    // ...(cmsPermissions
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: "",
    //           label: "CMS",
    //           active: pathname.split('/')[1] == 'cms',
    //           icon: Bolt,
    //           submenus: [
    //             ...(permissions.includes("doctor_cms_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/cms/doctor",
    //                   label: "Doctor Pages",
    //                   active: pathname === "/cms/doctor"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("patient_cms_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/cms/patient",
    //                   label: "Patient Pages",
    //                   active: pathname === "/cms/patient"
    //                 },
    //               ]
    //               : []),

    //             // ...(permissions.includes("slider_list") ||
    //             //   !hasSubAdmin
    //             //   ? [
    //             //     {
    //             //       href: "/slider/list",
    //             //       label: "Slider",
    //             //       active: pathname === "/slider/list"
    //             //     },
    //             //   ]
    //             //   : []),
    //           ]
    //         }
    //       ]
    //     },
    //   ]
    //   : []),

    // ...(notificationPermissions
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: "",
    //           label: "Notification",
    //           active: pathname.split('/')[1] == 'notification',
    //           icon: BellRing,
    //           submenus: [
    //             ...(permissions.includes("notification_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/notification/list",
    //                   label: "Notification",
    //                   active: pathname === "/notification/list"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("push_notification_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/notification/send-list",
    //                   label: "Push Notification",
    //                   active: pathname === "/notification/send-list" || pathname === "/notification/send"
    //                 },
    //               ]
    //               : []),

    //           ]
    //         }
    //       ]
    //     },
    //   ]
    //   : []),

    // ...(adminSettingPermissions
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: "",
    //           label: "Admin Setting",
    //           // active: pathname.split('/')[1] == 'admin',
    //           active: [
    //             "/admin/list",
    //             "/admin/role/list",
    //             "/admin/role/add",
    //             "/admin/role/edit",
    //             "/admin/admin-activites",
    //             "/admin/shipping-charge",
    //             "/admin/setting",
    //             "/doctor/admin-fees",
    //             "/appointment/admin-fees",
    //             "/doctor/consulation-charge",
    //             "/order/admin-fees",
    //           ].includes(pathname),

    //           icon: Settings,
    //           submenus: [
    //             ...(permissions.includes("admin_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/admin/list",
    //                   label: "Admin List",
    //                   active: pathname === "/admin/list"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("role_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/admin/role/list",
    //                   label: "Role List",
    //                   active: pathname === "/admin/role/list" || pathname === "/admin/role/add" || pathname === "/admin/role/edit"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("admin_activities_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/admin/admin-activites",
    //                   label: "Admin Activites",
    //                   active: pathname === "/admin/admin-activites"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("shipping_changes_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/admin/shipping-charge",
    //                   label: "Shipping Charge",
    //                   active: pathname === "/admin/shipping-charge"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("coupon_setting_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/admin/setting",
    //                   label: "Coupon Setting",
    //                   active: pathname === "/admin/setting"
    //                 },
    //               ]
    //               : []),

    //               ...(permissions.includes("appointment_admin_fees_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/appointment/admin-fees",
    //                   label: "Appointment Charge",
    //                   active: pathname === "/appointment/admin-fees"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("doctor_admin_fees_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/doctor/admin-fees",
    //                   label: "Withdraw Request Charge",
    //                   active: pathname === "/doctor/admin-fees"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("order_cancel_charge_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/order/admin-fees",
    //                   label: "Order Cancel Charge",
    //                   active: pathname === "/order/admin-fees"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("doctor_consultation_charge_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/doctor/consulation-charge",
    //                   label: "Doctor Consultation Charge",
    //                   active: pathname === "/doctor/consulation-charge"
    //                 },
    //               ]
    //               : []),

    //           ]
    //         }
    //       ]
    //     },
    //   ]
    //   : []),

    // ...(resellerPermissions
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: "",
    //           label: "Reseller",
    //           active: pathname.split('/')[1] == 'reseller',
    //           icon: Store,
    //           submenus: [
    //             ...(permissions.includes("reseller_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/reseller/reseller-list",
    //                   label: "Reseller List",
    //                   active: pathname === "/reseller/reseller-list" || pathname === "/reseller/coupon-list"
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("discount_coupon_list") ||
    //               !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/reseller/discount-coupon",
    //                   label: "Discount Coupons",
    //                   active: pathname === "/reseller/discount-coupon"
    //                 },
    //               ]
    //               : []),

    //           ]
    //         }
    //       ]
    //     },
    //   ]
    //   : []),

    // ...(supportTicketPermissions
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: "",
    //           label: "Support Ticket",
    //           active: [
    //             "/support-ticket/doctor",
    //             "/support-ticket/patient",
    //             "/support",
    //           ].includes(pathname),
    //           icon: Headphones,
    //           submenus: [
    //             ...(permissions.includes("doctor_support_ticket_list") || !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/support-ticket/doctor",
    //                   label: "Doctor",
    //                   active: pathname.includes("doctor") || 
    //                          (pathname === "/support" && !window.location.href.includes("patient"))
    //                 },
    //               ]
    //               : []),

    //             ...(permissions.includes("patient_support_ticket_list") || !hasSubAdmin
    //               ? [
    //                 {
    //                   href: "/support-ticket/patient",
    //                   label: "Patient",
    //                   active: pathname.includes("patient") || 
    //                          (pathname === "/support" && window.location.href.includes("patient"))
    //                 },
    //               ]
    //               : []),
    //           ]
    //         }
    //       ]
    //     },
    //   ]
    //   : []),


  ];
}
