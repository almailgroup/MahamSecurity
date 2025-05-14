'use client'
import { ContentLayout } from "@/components/layout/contentLayout"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Camera } from "lucide-react"
import Image from "next/image"
import { useEffect, useState } from "react"
import AccountSetting from "./AccountSetting"
import ChangePassword from "./ChangePassword"
import { authStore } from "@/context/AuthProvider"
import { toast } from "react-toastify"
import { ImagePath } from "@/Constant"
import permissionProvider from "@/context/PermissionProvider"
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const Setting = ({ t }: { t: (key: string) => string }) => {
    const { admin, permissions } = permissionProvider();
    return (
        <Tabs defaultValue="account">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-y-4 lg:gap-4 xl:gap-6">
                <Card className="col-span-1 h-[max-content]">
                    <CardContent>


                        <TabsList className="h-[unset] flex flex-col gap-3 p-2">
                            <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="account">
                                <span className="me-2">{t("general_module.account_settings")}</span>
                            </TabsTrigger>
                            <TabsTrigger className="w-full justify-center lg:justify-start px-0 sm:px-2" value="password">
                                <span className="me-2">{t("general_module.change_password")}</span>
                            </TabsTrigger>
                        </TabsList>

                    </CardContent>
                </Card>
                <div className="col-span-2">
                    {(admin == 0 ||
                        (admin == 1 && permissions.includes("admin_view_profile"))) && (
                            <TabsContent value="account">
                                <AccountSetting t={t} />
                            </TabsContent>
                        )}
                    {(admin == 0 ||
                        (admin == 1 && permissions.includes("admin_change_password"))) && (
                            <TabsContent value="password">
                                <ChangePassword t={t} />
                            </TabsContent>
                        )}
                </div>
            </div>
        </Tabs>
    );
}

export default Setting;
