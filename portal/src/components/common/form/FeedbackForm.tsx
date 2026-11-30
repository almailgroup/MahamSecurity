import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type FeedbackFormProps = {};

const FeedbackForm = ({ }: FeedbackFormProps) => {
    return (
        <form>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 lg:gap-6 mb-3">
                <div className="">
                    <label className="text-sm mb-1 inline-block">LinkedIn</label>
                    <Input type="email" placeholder="https://linkedIn.com" />
                </div>
                <div className="">
                    <label className="text-sm mb-1 inline-block">Github</label>
                    <Input type="text" placeholder="https://github.com" />
                </div>
            </div>
            <div className="mb-3">
                <label className="text-sm mb-1 inline-block">Select State</label>
                <Select>
                    <SelectTrigger className="">
                        <SelectValue placeholder="Choose..." />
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
            <div className="mb-3">
                <label className="text-sm mb-1 inline-block">Give Feedback</label>
                <Textarea />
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

export default FeedbackForm;
