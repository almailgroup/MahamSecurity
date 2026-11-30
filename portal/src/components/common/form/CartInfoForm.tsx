import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

type CartInfoFormProps = {};

const CartInfoForm = ({ }: CartInfoFormProps) => {
    return (
        <form>
            <div className="mb-3">
                <label className="text-sm mb-1 inline-block">Placeholder Name</label>
                <Input type="text" placeholder="Placeholder Name" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 lg:gap-6 mb-3">
                <div className="">
                    <label className="text-sm mb-1 inline-block">Card Number</label>
                    <Input type="text" placeholder="xxxx xxxx xxxx xxxx" />
                </div>
                <div className="">
                    <label className="text-sm mb-1 inline-block">Expiration(MM/YY)</label>
                    <Input type="text" placeholder="xx/xx" />
                </div>
                <div className="">
                    <label className="text-sm mb-1 inline-block">CVV Number</label>
                    <Input type="text" />
                </div>
            </div>
            <div className="mb-3">
                <label className="text-sm mb-1 inline-block">Upload Documentation</label>
                <Input
                    type="file"
                    className="block w-full px-2 text-sm text-secondary file:mt-1 file:mr-4 file:py-1 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-medium file:bg-primary/30 file:text-primary hover:file:bg-primary/80 hover:file:text-white"
                />
            </div>
            <div className="flex items-center gap-3">
                <Checkbox className="h-4 w-4" id="check" />
                <label htmlFor="check" className="text-sm">
                    All the above information is correct
                </label>
            </div>
        </form>
    );
};

export default CartInfoForm;
