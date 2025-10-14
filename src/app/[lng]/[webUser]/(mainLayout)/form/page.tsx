"use client";
import BasicInfoForm from "@/components/common/form/BasicInfoForm";
import CartInfoForm from "@/components/common/form/CartInfoForm";
import CongratulationPage from "@/components/common/form/CongratulationPage";
import FeedbackForm from "@/components/common/form/FeedbackForm";
import FaceBookIcon from "@/components/icons/FaceBookIcon";
import GoogleIcon from "@/components/icons/GoogleIcon";
import { ContentLayout } from "@/components/layout/contentLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import H5 from "@/components/ui/h5";
import H6 from "@/components/ui/h6";
import { Input } from "@/components/ui/input";
import { InputIcon } from "@/components/ui/input-icon";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MailIcon, User2, UserCheck2 } from "lucide-react";
import { useState } from "react";

export default function SimplePage() {
    const [step, setStep] = useState(1);
    return (
        <ContentLayout title="Dashboard">
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-y-6 xl:gap-6 mb-6">
                <Card className="col-span-2">
                    <CardHeader>
                        <H5>Form</H5>
                    </CardHeader>
                    <CardContent>
                        <form>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-3">
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">First Name</label>
                                    <Input type="text" />
                                </div>
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">Middle Name</label>
                                    <Input type="text" />
                                </div>
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">Contact Number</label>
                                    <Input type="tel" />
                                </div>
                                <div className="">
                                    <Input labelText={"Email"} error={"sdsadx sdda sfaawda"} type="email" />
                                </div>
                                <div className="">
                                    <InputIcon prefixIcon={<User2 className="w-5 h-5 block" />} suffixIcon={<UserCheck2 className="w-5 h-5 block" />} labelText={"Email"} type="email" />
                                </div>
                            </div>
                            <div className="mb-3">
                                <label className="text-sm mb-1 inline-block">Massage</label>
                                <Textarea />
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5 mb-3">
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">Country</label>
                                    <Select>
                                        <SelectTrigger className="">
                                            <SelectValue placeholder="Select Country" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>Fruits</SelectLabel>
                                                <SelectItem value="banana">India</SelectItem>
                                                <SelectItem value="apple">Africa</SelectItem>
                                                <SelectItem value="blueberry">Indonesia</SelectItem>
                                                <SelectItem value="grapes">U.K</SelectItem>
                                                <SelectItem value="pineapple">U.S</SelectItem>
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">State</label>
                                    <Input type="tel" />
                                </div>
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">Zip Code</label>
                                    <Input type="text" />
                                </div>
                                <div className="flex items-center gap-3">
                                    <Checkbox className="h-4 w-4" />
                                    <label htmlFor="" className="text-sm">
                                        Remember me for next time
                                    </label>
                                </div>
                            </div>
                            <hr />
                            <div className="my-3">
                                <label className="text-sm inline-block mb-1">Check Box</label>
                                <div className="flex items-center gap-5 xl:gap-10 flex-wrap">
                                    <div className="flex items-center gap-2">
                                        <Checkbox />
                                        <label className="text-sm">Php</label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Checkbox />
                                        <label className="text-sm">Laravel</label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Checkbox />
                                        <label className="text-sm">React js</label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Checkbox />
                                        <label className="text-sm">Node js</label>
                                    </div>
                                </div>
                            </div>
                            <div className="">
                                <label className="text-sm inline-block mb-1">Gander</label>
                                <RadioGroup defaultValue="comfortable" className="flex items-center gap-5 xl:gap-10">
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="default" id="r1" />
                                        <label htmlFor="r1" className="text-sm">
                                            Male
                                        </label>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="comfortable" id="r2" />
                                        <label htmlFor="r2" className="text-sm">
                                            Female
                                        </label>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="compact" id="r3" />
                                        <label htmlFor="r3" className="text-sm">
                                            Other
                                        </label>
                                    </div>
                                </RadioGroup>
                            </div>
                        </form>
                    </CardContent>
                </Card>
                <Card className="py-10">
                    <CardHeader className="pb-2 xl:pb-2">
                        <H5 className={"text-center"}>Login Form</H5>
                    </CardHeader>
                    <CardContent>
                        <form>
                            <div className="grid grid-cols-1 gap-5 mb-3">
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">Email </label>
                                    <Input type="text" />
                                </div>
                                <div className="">
                                    <label className="text-sm mb-1 inline-block">Password</label>
                                    <Input type="password" />
                                </div>
                                <div className="flex items-center gap-3">
                                    <Checkbox className="h-4 w-4" />
                                    <label htmlFor="" className="text-sm">
                                        Remember me for next time
                                    </label>
                                </div>
                                <Button size={"sm"}>Login</Button>
                                <div className="relative flex items-center">
                                    <div className="w-full">
                                        <hr className="border-primary" />
                                    </div>
                                    <div className="px-5">OR</div>
                                    <div className="w-full">
                                        <hr className="border-primary" />
                                    </div>
                                </div>
                                <Button variant={"outline"}>
                                    <GoogleIcon className={"w-5 h-5 me-2"} />
                                    Sign in with Google
                                </Button>
                                <Button variant={"outline"}>
                                    <FaceBookIcon className={"w-6 h-6 me-2"} />
                                    Continue with Facebook
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
            <Card className="xl:w-1/2">
                <CardHeader>
                    <H5 className={"mb-5"}>Step Form </H5>
                    <ul className="flex items-start lg:max-w-[80%] max-w-[unset] mx-auto w-full">
                        <li className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1`}>
                            <div className={`bg-primary text-white sm:h-9 h-7 sm:w-9 w-7 border border-secondary rounded-full flex items-center justify-center z-[1]`}>1</div>
                            <H6 className={`text-primary/90`}>Basic Info</H6>
                        </li>
                        <li
                            className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1 relative before:absolute before:w-full before:h-[2px] ${step > 1 ? "before:bg-primary" : "before:bg-primary/20"
                                } sm:before:top-[18px] before:top-3 before:end-1/2`}
                        >
                            <div
                                className={`${step > 1 ? "bg-primary text-white border border-secondary" : "bg-muted-foreground border border-primary text-white/50"
                                    } sm:h-9 h-7 sm:w-9 w-7 rounded-full flex items-center justify-center z-[1]`}
                            >
                                2
                            </div>
                            <H6 className={`${step > 1 ? "text-primary/90" : "text-secondary/50"}`}>Cart Info</H6>
                        </li>
                        <li
                            className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1 relative before:absolute before:w-full before:h-[2px] ${step > 2 ? "before:bg-primary" : "before:bg-primary/20"
                                } sm:before:top-[18px] before:top-3 before:end-1/2`}
                        >
                            <div
                                className={`${step > 2 ? "bg-primary text-white border border-secondary" : "bg-muted-foreground border border-primary text-white/50"
                                    } sm:h-9 h-7 sm:w-9 w-7 rounded-full flex items-center justify-center z-[1]`}
                            >
                                3
                            </div>
                            <H6 className={`${step > 2 ? "text-primary/90" : "text-secondary/50"}`}>Feedback</H6>
                        </li>
                        <li
                            className={`flex flex-col items-center w-1/4 flex-grow md:gap-2 gap-1 relative before:absolute before:w-full before:h-[2px] ${step > 3 ? "before:bg-primary" : "before:bg-primary/20"
                                } sm:before:top-[18px] before:top-3 before:end-1/2`}
                        >
                            <div
                                className={`${step > 3 ? "bg-primary text-white border border-secondary" : "bg-muted-foreground border border-primary text-white/50"
                                    } sm:h-9 h-7 sm:w-9 w-7 rounded-full flex items-center justify-center z-[1]`}
                            >
                                4
                            </div>
                            <H6 className={`${step > 3 ? "text-primary/90" : "text-secondary/50"}`}>Finish</H6>
                        </li>
                    </ul>
                </CardHeader>
                <CardContent>
                    <div className="min-h-[300px]">{step == 1 ? <BasicInfoForm /> : step == 2 ? <CartInfoForm /> : step == 3 ? <FeedbackForm /> : <CongratulationPage />}</div>
                </CardContent>
                <CardFooter className="justify-end gap-2 lg:gap-3 pt-0 xl:pt-0">
                    <Button size={"sm"} onClick={() => step > 1 && setStep(step - 1)} disabled={step === 1 ? true : false}>
                        Prev
                    </Button>
                    <Button size={"sm"} onClick={() => step < 4 && setStep(step + 1)} disabled={step === 4 ? true : false}>
                        Next
                    </Button>
                </CardFooter>
            </Card>
        </ContentLayout>
    );
}
