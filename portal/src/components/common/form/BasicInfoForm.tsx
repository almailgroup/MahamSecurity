import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

type BasicInfoFormProps = {};

const BasicInfoForm = ({ }: BasicInfoFormProps) => {
    return (
        <form>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 lg:gap-6 mb-3">
                <div className="">
                    <label className="text-sm mb-1 inline-block">Email</label>
                    <Input type="email" placeholder="abc@gmail.com" />
                </div>
                <div className="">
                    <label className="text-sm mb-1 inline-block">First Name</label>
                    <Input type="text" placeholder="Enter Your Name" />
                </div>
            </div>
            <div className="mb-3">
                <label className="text-sm mb-1 inline-block">Password</label>
                <Input type="password" placeholder="Enter Your Password" />
            </div>
            <div className="mb-3">
                <label className="text-sm mb-1 inline-block">Confirm Password</label>
                <Input type="password" placeholder="Enter Your Confirm Password" />
            </div>
            <div className="flex items-center gap-3">
                <Checkbox className="h-4 w-4" />
                <label htmlFor="" className="text-sm">
                    Agree to terms and conditions
                </label>
            </div>
        </form>
    );
};

export default BasicInfoForm;
