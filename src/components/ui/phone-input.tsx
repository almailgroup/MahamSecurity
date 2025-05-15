import { FC } from 'react';
import { PhoneInput as PhoneInputMain } from 'react-international-phone';
import 'react-international-phone/style.css';

interface PhoneInputProps {
    field?: any;
    disabled?: boolean
}

const PhoneInput: FC<PhoneInputProps> = ({ field, disabled= false, ...props }) => {
    return (
        <PhoneInputMain
            {...props}
            {...field}
            disableFocusAfterCountrySelect={true}
            forceDialCode={true}
            disabled={disabled}
            placeholder='Enter Phone Number'
            className='relative'
            defaultCountry='cu'
            inputClassName='text-dark dark:!text-white !font-medium !flex-grow !ps-16 !border !border-border !h-[40px] !rounded-md flex items-center relative !bg-background border-border'
            countrySelectorStyleProps={{ buttonClassName: "!border-0 !border-e !pe-1 !border-border !bg-background absolute !top-1/2 tranform -translate-y-1/2 !start-2 w-[50px] !h-auto !z-10", dropdownStyleProps: { className: "!bg-card !border !border-border !outlined-none !mt-3 p-2 w-[340px] sm:!w-[460px] lg:!w-[480px] rounded-[4px] overflow-hidden", listItemClassName: "!flex !items-center gap-3 text-dark dark:!text-white bg-background hover:!bg-card", listItemCountryNameClassName: "text-dark dark:!text-white !flex-grow !text-xs !font-500", listItemDialCodeClassName: "text-dark dark:!text-white" } }}
        />
    )
}
PhoneInput.displayName = 'PhoneInput'

export default PhoneInput