import MainLogo from "@/components/icons/mainLogo"
import { buttonVariants } from "@/components/ui/button"
import Divider from "@/components/ui/divider"
import H1 from "@/components/ui/h1"
import H2 from "@/components/ui/h2"
import H3 from "@/components/ui/h3"
import { Input } from "@/components/ui/input"
import { InputCheckbox } from "@/components/ui/input-checkbox"
import { InputPassWord } from "@/components/ui/input-password"
import { ImagePath } from "@/Constant"
import { cn } from "@/lib/utils"
import Link from "next/link"

type registerProps = {}

export default function page({ }: registerProps) {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3 dark:bg-card">
            <div className="lg:col-span-3 xl:col-span-2 right-part">
                <div style={{ backgroundImage: `url(${ImagePath}/auth/login-bg.webp)` }} className="bg-cover bg-center h-full px-4 sm:px-6 py-10 lg:p-10 lg:flex flex-col lg:items-start lg:justify-between">
                    <Link href={"/dashboard"} className="lg:hidden block mb-6"><MainLogo className="h-10 text-primary dark:text-white" /></Link>
                    <H2 className={"text-white !leading-normal mt-auto"} >The Search Engine for <br /> Digital Partner Discovery</H2>
                </div>
            </div>
            <div className="lg:col-span-2 xl:col-span-1 left-part px-6 py-10 xl:p-10 lg:min-h-screen">
                <div className="flex flex-col max-w-md mx-auto h-full">
                    <Link href={"/dashboard"} className="hidden lg:block"><MainLogo className="h-10 text-primary dark:text-white" /></Link>
                    <div className="lg:pt-16 xl:pt-20 ">
                        <div className="">
                            <H1 variant="h2" className={"mb-5 text-primary"}>Sign Up</H1>
                            <H3 variant="h4" className={"mb-3"}>Sign up for new account </H3>
                            <p className="text-muted">Thank you for getting back to Elaunch, Let's access our the best recommendation contact for you.</p>
                            <Divider />
                            <div className="">
                                <form action="" className="mb-6">
                                    <Input labelText={"Full Name"} groupClassName="mb-4" size={"lg"} placeholder="Enter your full name" />
                                    <Input labelText={"Email"} groupClassName="mb-4" size={"lg"} placeholder="Enter your Email" />
                                    <Input labelText={"Phone Number"} groupClassName="mb-4" size={"lg"} placeholder="Enter your number" />
                                    <InputPassWord labelText={"Password"} groupClassName="mb-4" size={"lg"} placeholder="Enter your Password" />
                                    <InputPassWord labelText={"Confirm Password"} groupClassName="mb-4" size={"lg"} placeholder="Enter your Password" />
                                    <div className="mb-6">
                                        <InputCheckbox labelText={<>Agree <Link href={"#"} className="text-primary font-medium">Trems and Conditions</Link></>} />
                                    </div>
                                    <Link className={cn("w-full uppercase", buttonVariants())} href={"/login"}>Submit</Link>
                                </form>
                                <p className="text-muted text-center">Already have an account? <Link href={"/login"} className="text-primary font-semibold">Login Now</Link></p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}