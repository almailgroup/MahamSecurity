import { cn } from "@/lib/utils";
import { isRtlLanguage } from "@/i18n/settings";
import { useParams } from "next/navigation";
import { FC } from "react";
import { PhoneInput as PhoneInputMain } from "react-international-phone";
import "react-international-phone/style.css";

interface PhoneInputProps {
   onChange?: (val: string) => void; // Made optional
   value?: string; // Made optional
   disabled?: boolean;
   form?: any;
   setIsoCode?: (isoCode: string) => void;
   onBlur?: () => void;
   field?: {
      // Added field object support
      name?: string;
      value?: string;
      onChange?: (val: string) => void;
      onBlur?: () => void;
   };
   className?: string;
}

const PhoneInput: FC<PhoneInputProps> = ({
   onChange,
   value,
   form,
   disabled = false,
   setIsoCode,
   onBlur,
   field,
   className,
}) => {
   const params = useParams() as { lng: string };
   const { lng } = params;

   const handleChange = (val: string, { country }: { country: any }) => {
      setIsoCode?.(country.iso2.toUpperCase());
      const fullNumber = `+${country.dialCode} ${val.replace(`+${country.dialCode}`, " ").trim()}`;

      if (form) {
         form.setValue("safeMobileNumber", val.replace(`+${country.dialCode}`, " ").trim());
      }

      // Safely call onChange (either from field or direct prop)
      const changeHandler = field?.onChange ?? onChange;
      if (changeHandler) {
         changeHandler(fullNumber);
      }
   };

   return (
      <PhoneInputMain
         value={field?.value ?? value} // Use field value if available
         onChange={(val: any, meta: any) => handleChange(val, meta)}
         onBlur={field?.onBlur ?? onBlur} // Use field onBlur if available
         disableFocusAfterCountrySelect={true}
         forceDialCode={true}
         disabled={disabled}
         placeholder="Enter Phone Number"
         className="relative"
         defaultCountry="in"
         inputClassName={cn(
            "text-dark dark:!text-white !font-medium !flex-grow !border !border-border !h-[40px] !rounded-md flex items-center relative !bg-background dark:!bg-secondary border-border rtl:text-right",
            isRtlLanguage(lng) ? "!pe-16" : "!ps-16"
         )}
         countrySelectorStyleProps={{
            buttonClassName:
               "!border-0 !border-e !pe-1 !border-border !bg-background dark:!bg-secondary absolute !top-1/2 tranform -translate-y-1/2 !start-2 w-[50px] !h-auto !z-10",
            dropdownStyleProps: {
               className: cn(
                  "!bg-card !border !border-border !outlined-none p-2 !w-[327px] sm:!w-[400px] rounded-[4px] overflow-hidden start-0",
                  className
               ),
               listItemClassName: "!flex !items-center gap-3 text-dark dark:!text-white bg-background hover:!bg-card",
               listItemCountryNameClassName: "text-dark dark:!text-white !flex-grow !text-xs !font-500",
               listItemDialCodeClassName: "text-dark dark:!text-white",
            },
         }}
      />
   );
};

PhoneInput.displayName = "PhoneInput";

export default PhoneInput;
