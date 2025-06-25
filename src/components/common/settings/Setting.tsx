'use client'
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import AccountSetting from "./AccountSetting"
import ChangePassword from "./ChangePassword"
import EmailSettings from "./EmailSettings"
import CompanySetting from "./CompanySetting"
import { UserType } from "@/actions/clientCommon"
import { useAuthStore } from "@/hooks/useAuthStore"
import { AuthStoreProps } from "@/context/createAuthStore"
import permissionProvider from "@/context/PermissionProvider"

const Setting = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData }: AuthStoreProps = useStore();
    const { permissions } = permissionProvider();

    return (
        <Tabs defaultValue="account">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-y-4 lg:gap-4 xl:gap-6">
                <Card className="col-span-1">
                    <CardContent>
                        <TabsList className="h-[unset] flex flex-col gap-1 p-2">
                            {([UserType.COMPANY, UserType.ADMIN,UserType.SITES].includes(adminData.userType) ||
                                ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                    permissions.includes("admin_profile_view")) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                    permissions.includes("company_profile_view"))) && (
                                    <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="account">
                                        <span className="me-2">{t("general_module.user_profile")}</span>
                                    </TabsTrigger>
                                )}
                            {([UserType.COMPANY, UserType.ADMIN,UserType.SITES].includes(adminData.userType) ||
                                ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                    permissions.includes("admin_changes_password")) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                    permissions.includes("company_changes_password"))) && (
                                    <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="password">
                                        <span className="me-2">{t("general_module.change_password")}</span>
                                    </TabsTrigger>
                                )}
                            {([UserType.ADMIN].includes(adminData.userType) ||
                                ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                    permissions.includes("smtp_view"))) && (
                                    <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="emailSetting">
                                        <span className="me-2">{t("general_module.email_setting")}</span>
                                    </TabsTrigger>
                                )}
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                    permissions.includes("company_setting_view"))) && (
                                    <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="companySetting">
                                        <span className="me-2">{t("general_module.company_setting")}</span>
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
                    <TabsContent value="emailSetting">
                        <EmailSettings t={t} />
                    </TabsContent>
                    <TabsContent value="companySetting">
                        <CompanySetting t={t} />
                    </TabsContent>
                </div>
            </div>
        </Tabs>
    );
}

export default Setting;
