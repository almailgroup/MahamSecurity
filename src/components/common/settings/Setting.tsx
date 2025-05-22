'use client'
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import AccountSetting from "./AccountSetting"
import ChangePassword from "./ChangePassword"
import permissionProvider from "@/context/PermissionProvider"
import EmailSettings from "./EmailSettings"
import { authStore } from "@/context/AuthProvider"

const Setting = ({ t }: { t: (key: string) => string }) => {
    const { admin, permissions } = permissionProvider();
    const { adminData } = authStore();
    console.log(adminData);

    return (
        <Tabs defaultValue="account">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-y-4 lg:gap-4 xl:gap-6">
                <Card className="col-span-1 h-[max-content]">
                    <CardContent>

                        <TabsList className="h-[unset] flex flex-col gap-3 p-2">
                            <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="account">
                                <span className="me-2">{t("general_module.user_profile")}</span>
                            </TabsTrigger>
                            <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="password">
                                <span className="me-2">{t("general_module.change_password")}</span>
                            </TabsTrigger>
                            <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="emailSetting">
                                <span className="me-2">{t("general_module.email_setting")}</span>
                            </TabsTrigger>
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
                </div>
            </div>
        </Tabs>
    );
}

export default Setting;
