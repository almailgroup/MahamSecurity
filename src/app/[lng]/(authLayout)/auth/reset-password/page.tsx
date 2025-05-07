import MainLogo from "@/components/icons/mainLogo"
import { buttonVariants } from "@/components/ui/button"
import Divider from "@/components/ui/divider"
import H1 from "@/components/ui/h1"
import H2 from "@/components/ui/h2"
import { InputPassWord } from "@/components/ui/input-password"
import { ImagePath } from "@/Constant"
import { cn } from "@/lib/utils"
import Link from "next/link"

type forgotPasswordProps = {}

export default function ForgotPassword({ }: forgotPasswordProps) {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3">
            <div className="lg:col-span-3 xl:col-span-2 right-part">
                <div style={{ backgroundImage: `url(${ImagePath}/auth/login-bg.webp)` }} className="bg-cover bg-center h-full px-4 sm:px-6 py-10 lg:p-10 lg:flex flex-col lg:items-start lg:justify-between">
                    <Link href={"/dashboard"} className="lg:hidden block mb-6"><MainLogo className="h-10 text-primary dark:text-white" /></Link>
                    <H2 className={"text-white !leading-normal mt-auto"} >Set your  Partner <br />Recruitment on Auto Pilot</H2>
                </div>
            </div>
            <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-10 xl:p-10 lg:min-h-screen">
                <div className="flex flex-col max-w-md mx-auto h-full">
                    <Link href={"/dashboard"} className="hidden lg:block"><MainLogo className="h-10 text-primary dark:text-white" /></Link>
                    <div className="lg:pt-16 xl:pt-20 ">
                        <div className="">
                            <H1 variant="h2" className={"mb-5 text-primary"}>Reset Password</H1>
                            <p className="text-muted">Enter your new password below to complete the reset process. Ensure it is strong and secure</p>
                            <Divider />
                            <div className="">
                                <form action="" className="mb-6">
                                    <InputPassWord labelText={"New Password"} groupClassName="mb-4" size={"lg"} placeholder="Enter your Password" />
                                    <InputPassWord labelText={"Repet New Password"} groupClassName="mb-6" size={"lg"} placeholder="Enter your Password" />
                                    <Link className={cn("w-full uppercase", buttonVariants())} href={"/dashboard"}>Submit</Link>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}