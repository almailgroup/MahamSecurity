"use client";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AccountSetting from "./AccountSetting";
import ChangePassword from "./ChangePassword";
// import EmailSettings from "./EmailSettings";
import CompanySetting from "./CompanySetting";
import SiteQRSection from "@/components/common/sites/SiteQRSection";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { AuthStoreProps } from "@/context/createAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { isRtlLanguage } from "@/i18n/settings";

const Setting = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const useStore = useAuthStore();
    const { adminData }: AuthStoreProps = useStore();
    const { permissions } = permissionProvider();
    const [activeTab, setActiveTab] = useState("account");
    const handleTabChange = (val: string) => {
        setActiveTab(val);
    };

    useEffect(() => {
        if ([UserType.SUB_ADMIN].includes(adminData.userType)) {
            const profileAllowed = permissions.includes("admin_profile_view");
            const passwordAllowed = permissions.includes("admin_changes_password");
            // const emailAllowed = permissions.includes("smtp_view");

            const priorityTabs = [
                { key: "account", allowed: profileAllowed },
                { key: "password", allowed: passwordAllowed },
                // { key: "emailSetting", allowed: emailAllowed },
            ];

            const current = priorityTabs.find((tab) => tab.key === activeTab);

            if (current?.allowed) return;

            const firstAllowedTab = priorityTabs.find((tab) => tab.allowed);
            if (firstAllowedTab && activeTab !== firstAllowedTab.key) {
                setActiveTab(firstAllowedTab.key);
            }
        }
        if ([UserType.COMPANY_ROLE].includes(adminData.userType)) {
            const profileAllowed = permissions.includes("company_profile_view");
            const passwordAllowed = permissions.includes("company_changes_password");
            const cmpAllowed = permissions.includes("company_setting_view");

            const priorityTabs = [
                { key: "account", allowed: profileAllowed },
                { key: "password", allowed: passwordAllowed },
                { key: "companySetting", allowed: cmpAllowed },
            ];

            const current = priorityTabs.find((tab) => tab.key === activeTab);

            if (current?.allowed) return;

            const firstAllowedTab = priorityTabs.find((tab) => tab.allowed);
            if (firstAllowedTab && activeTab !== firstAllowedTab.key) {
                setActiveTab(firstAllowedTab.key);
            }
        }
    }, [permissions, adminData.userType, activeTab]);

    return (
        <Tabs value={activeTab} onValueChange={handleTabChange}>
            <div
                className={cn("grid grid-cols-1 lg:grid-cols-3 gap-y-4 lg:gap-4 xl:gap-6")}
                dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
            >
                <Card className="col-span-1">
                    <CardContent>
                        <TabsList className="h-[unset] flex flex-col gap-1 p-2">
                            {([UserType.COMPANY, UserType.ADMIN, UserType.SITE_SUPERVISOR].includes(adminData.userType) ||
                                ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                    permissions.includes("admin_profile_view")) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    permissions.includes("company_profile_view"))) && (
                                    <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="account">
                                        <span className="me-2">{t("general_module.user_profile")}</span>
                                    </TabsTrigger>
                                )}
                            {([UserType.COMPANY, UserType.ADMIN, UserType.SITE_SUPERVISOR].includes(adminData.userType) ||
                                ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                    permissions.includes("admin_changes_password")) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    permissions.includes("company_changes_password"))) && (
                                    <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="password">
                                        <span className="me-2">{t("general_module.change_password")}</span>
                                    </TabsTrigger>
                                )}
                            {/* {([UserType.ADMIN].includes(adminData.userType) ||
                                ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("smtp_view"))) && (
                                    <TabsTrigger
                                        className="w-full justify-center lg:justify-start px-0 sm:px-2"
                                        value="emailSetting"
                                    >
                                        <span className="me-2">{t("general_module.email_setting")}</span>
                                    </TabsTrigger>
                                )} */}
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    permissions.includes("company_setting_view"))) && (
                                    <TabsTrigger
                                        className="w-full justify-center lg:justify-start px-0 sm:px-2"
                                        value="companySetting"
                                    >
                                        <span className="me-2">{t("general_module.company_setting")}</span>
                                    </TabsTrigger>
                                )}
                            {/* QR Code tab — only visible to site users */}
                            {[UserType.SITE_SUPERVISOR].includes(adminData.userType) && (
                                <TabsTrigger
                                    className="w-full justify-center lg:justify-start px-0 sm:px-2"
                                    value="qrCode"
                                >
                                    <span className="me-2">{t("site.site_qr_code") || "QR Code"}</span>
                                </TabsTrigger>
                            )}
                        </TabsList>
                    </CardContent>
                </Card>
                <div className="col-span-2">
                    <TabsContent value="account">
                        <AccountSetting t={t} />
                    </TabsContent>
                    <TabsContent value="password">
                        <ChangePassword t={t} />
                    </TabsContent>
                    {/* <TabsContent value="emailSetting">
                        <EmailSettings t={t} />
                    </TabsContent> */}
                    <TabsContent value="companySetting">
                        <CompanySetting t={t} />
                    </TabsContent>
                    {/* QR Code tab content — only for site users */}
                    {[UserType.SITE_SUPERVISOR].includes(adminData.userType) && (
                        <TabsContent value="qrCode">
                            <Card>
                                <CardContent className="pt-6">
                                    <SiteQRSection
                                        siteId={adminData._id || adminData.id}
                                        qrKey={adminData.qrKey}
                                        qrGeneratedAt={adminData.qrGeneratedAt}
                                        t={t}
                                        selfService={true}
                                        timezone={adminData?.attendanceTimezone ?? ""}
                                        extraInvalidateKeys={[["adminProfile"]]}
                                    />
                                </CardContent>
                            </Card>
                        </TabsContent>
                    )}
                </div>
            </div>
        </Tabs>
    );
};

export default Setting;
