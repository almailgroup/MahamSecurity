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
import { useParams } from "next/navigation"
import { useTranslation } from "@/i18n/client"
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

type Props = {}

function Setting({ }: Props) {
    const { lng } = useParams();
    const { t } = useTranslation(lng);
    const { adminData } = authStore();
    const [selectedImage, setSelectedImage] = useState<string | null>();
    const [uploadedImage, setUploadedImage] = useState("");
    const { admin, permissions } = permissionProvider();

    const handleImageChange = async (event: any) => {
        const file: any = event.target.files?.[0];
        if (file) {
            const allowedExtensions = /(\.jpeg|\.jpg|\.webp|\.png)$/i;
            const fileName = file?.name;
            if (!allowedExtensions.exec(fileName)) {
                toast.error("Please select only jpeg, jpg, png, webp file");
            } else {
                setUploadedImage(file);
                const userImgSrc = URL.createObjectURL(file); // Create a temporary URL for the file
                setSelectedImage(userImgSrc); // Set the selected image to the state
            }
        }
    };

    useEffect(() => {
        if (adminData?.image) {
            const image = `${BASE_URL}/${adminData?.image}`;
            setSelectedImage(image); // Fallback to server-stored image
        }
    }, [adminData]);

    return (
        <ContentLayout title="Setting">
            <Tabs defaultValue="account">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-y-4 lg:gap-4 xl:gap-6">
                    <Card className="col-span-1 h-[max-content]">
                        <CardContent>
                            <div className="flex items-center justify-center">
                                <div className='w-32 h-32 mx-auto relative'>
                                    <div className="w-full h-full rounded-full overflow-hidden">
                                        {selectedImage ? (
                                            <Image
                                                src={selectedImage} // Use the selected image
                                                alt="Profile Picture"
                                                width={240}
                                                height={240}
                                                className="w-full h-full object-cover object-center"
                                            />
                                        ) : (
                                            <div
                                                className="flex items-center justify-center font-bold text-2xl w-full h-full rounded-full"
                                                style={{
                                                    backgroundColor: "#ff4d94",
                                                    color: "#ccffff",
                                                    fontSize: "35px"
                                                }}
                                            >
                                                {`${adminData?.name?.charAt(0)?.toUpperCase() || ''}`}
                                            </div>
                                        )}
                                    </div>
                                    {(admin == 0 ||
                                        (admin == 1 &&
                                            permissions.includes("admin_update_profile"))) && (
                                            <div>
                                                <label
                                                    htmlFor="upload-file"
                                                    className="absolute cursor-pointer bg-background -bottom-0 end-1.5 w-8 h-8 rounded-full border-border bg-cream flex items-center justify-center border"
                                                >
                                                    <Camera className="text-color w-4" />
                                                </label>
                                                <input
                                                    className="hidden"
                                                    type="file"
                                                    id="upload-file"
                                                    accept="image/*"
                                                    onChange={handleImageChange}
                                                />
                                            </div>
                                        )}
                                </div>
                            </div>
                            <div className="text-center mt-2">
                                <h5>{adminData?.name}</h5>
                            </div>
                            <hr className="my-3 border-secondary/20" />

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
                                    <AccountSetting uploadedImage={uploadedImage} />
                                </TabsContent>
                            )}
                        {(admin == 0 ||
                            (admin == 1 && permissions.includes("admin_change_password"))) && (
                                <TabsContent value="password">
                                    <ChangePassword />
                                </TabsContent>
                            )}
                    </div>
                </div>
            </Tabs>
        </ContentLayout>
    );
}

export default Setting;
