import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBackdrop, DialogTitle } from '@headlessui/react';
import { X } from 'lucide-react';
import { useFormik, FormikProvider, ErrorMessage } from "formik"
import { createZodValidator } from '@/lib/validation';
import { releaseSalaryValidationSchema } from '@/validation/validations';
import { Input } from '@/components/ui/input';

interface ReleasePayslipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  initialData: any;
  t: (key: string) => string
}

const ReleasePayslipModal: React.FC<ReleasePayslipModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  t,
}) => {
  const releaseSalaryValidation = releaseSalaryValidationSchema(t);

  const presentDaysWage = initialData?.payrollSummary?.presentDaysWage || 0;
  const overTimeWage = initialData?.payrollSetting?.overTimeWage || 0;
  const unpaidLeaveCut = initialData?.payrollSummary?.unpaidLeaveCut || 0;
  const taxAmount = initialData?.payrollSummary?.taxAmount || 0;

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      overtimeMinutes: initialData?.summary?.overtimeMinutes || 0,
      bonus: initialData?.bonus || 0,
      // notes: initialData?.notes || '',
      accountNumber: initialData?.payrollSetting?.bankDetails?.accountNumber || '',
      accountHolderName: initialData?.payrollSetting?.bankDetails?.accountHolderName || '',
      bankName: initialData?.payrollSetting?.bankDetails?.bankName || '',
      swiftCode: initialData?.payrollSetting?.bankDetails?.swiftCode || '',
      // transactionId: '',
    },
    validateOnBlur: false,
    validate: createZodValidator(releaseSalaryValidation),
    onSubmit: async (values) => {
      console.log("Form values:", values);

      // Fix: Create a copy of values and handle empty strings for dates
      const submitValues = {
        ...values,
      };

      onSubmit(submitValues)
    },
  })

  const {
    values,
    handleSubmit,
    handleChange,
    getFieldProps,
    setFieldValue
  } = formik;

  const convertMinutesToHours = (minutes?: number) => {
    if (!minutes || minutes <= 0) return '0 min';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs > 0 ? `${hrs} hr ` : ''}${mins} min`;
  };

  // Live Net Salary calculation
  const hourlyWage = initialData?.payrollSetting?.hourlyWage || 0;
  const overtimeAmount = ((values.overtimeMinutes || 0) * hourlyWage * overTimeWage) / 60;
  const netSalary = presentDaysWage + overtimeAmount + Number(values.bonus || 0) - unpaidLeaveCut - taxAmount;

  // Helper to show disabled fields
  const DisabledField = ({ label, value, highlight = false }: { label: string; value: any; highlight?: boolean }) => (
    <div className={highlight ? "font-bold text-lg text-green-700" : ""}>
      <label className="block text-xs text-gray-500">{label}</label>
      <input
        value={value ?? ''}
        disabled
        className={`w-full border rounded p-2 bg-gray-100 text-gray-700 ${highlight ? "border-green-500 bg-green-50" : ""}`}
      />
    </div>
  );

  const limitToTwoDecimalPlaces = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (value.includes('.')) {
      const [integerPart, decimalPart] = value.split('.');
      if (decimalPart.length > 2) {
        event.target.value = `${integerPart}.${decimalPart.slice(0, 2)}`;
      }
    }
  };
  return (
    <Dialog open={isOpen} onClose={onClose} className="fixed z-50 inset-0 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen">
        <DialogBackdrop className="fixed inset-0 bg-black opacity-30" />
        <div className="relative bg-white rounded-lg shadow-xl p-6 w-full max-w-4xl z-10">
          <div className="flex flex-col space-y-1.5 text-center sm:text-left px-2 py-2 border-b border-border relative">
            <DialogTitle className="text-xl font-bold mb-2">Release Salary</DialogTitle>
            {/* <p className="text-sm text-gray-500">Review and update the salary details before releasing.</p> */}
            <Button onClick={onClose} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
              <X className="h-3 w-3" />
            </Button>
          </div>
          <FormikProvider value={formik}>
            <form onSubmit={handleSubmit} className="space-y-4 px-1 py-3">
              {/* Editable Section */}
              <div className="mb-2">
                <h3 className="font-semibold text-base mb-2 text-gray-700">Update & Release Salary</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label>Overtime Minutes</label>
                    {/* <input
                      type="number"
                      name="overtimeMinutes"
                      value={values.overtimeMinutes}
                      onChange={handleChange}
                      className="w-full border rounded p-2"
                      min={0}
                    /> */}
                    <Input
                      id="overtimeMinutes"
                      type="number"
                      placeholder={"Overtime Minutes"}
                      {...getFieldProps("overtimeMinutes")}
                      min={0}
                      onKeyDown={(e) => {
                        if (['e', 'E', '.', '+', '-'].includes(e.key)) {
                          e.preventDefault();
                        }
                      }}
                    />
                    <ErrorMessage name="overtimeMinutes" component="p" className="text-red-600 text-sm mt-1" />
                  </div>
                  <div>
                    <label>Bonus</label>
                    {/* <input
                      type="number"
                      name="bonus"
                      value={values.bonus}
                      onChange={handleChange}
                      className="w-full border rounded p-2"
                      min={0}
                    /> */}
                    <Input
                      id="bonus"
                      type="number"
                      placeholder={"Bonus"}
                      {...getFieldProps("bonus")}
                      min={0}
                      onKeyDown={(e) => {
                        if (['e', 'E', '+', '-'].includes(e.key)) {
                          e.preventDefault();
                        }
                      }}
                      onInput={limitToTwoDecimalPlaces}
                    />
                    <ErrorMessage name="bonus" component="p" className="text-red-600 text-sm mt-1" />
                  </div>
                  <div>
                    <label>Account Number</label>
                    {/* <input
                      name="accountNumber"
                      value={values.accountNumber}
                      onChange={handleChange}
                      className="w-full border rounded p-2"
                    /> */}
                    <Input id="accountNumber" type="text" placeholder={"Account Number"} {...getFieldProps("accountNumber")} />
                    <ErrorMessage name="accountNumber" component="p" className="text-red-600 text-sm mt-1" />
                  </div>
                  <div>
                    <label>Account Holder Name</label>
                    {/* <input
                      name="accountHolderName"
                      value={values.accountHolderName}
                      onChange={handleChange}
                      className="w-full border rounded p-2"
                    /> */}
                    <Input id="accountHolderName" type="text" placeholder={"Account Holder Name"} {...getFieldProps("accountHolderName")} />
                    <ErrorMessage name="accountHolderName" component="p" className="text-red-600 text-sm mt-1" />
                  </div>
                  <div>
                    <label>Bank Name</label>
                    {/* <input
                      name="bankName"
                      value={values.bankName}
                      onChange={handleChange}
                      className="w-full border rounded p-2"
                    /> */}
                    <Input id="bankName" type="text" placeholder={"Bank Name"} {...getFieldProps("bankName")} />
                    <ErrorMessage name="bankName" component="p" className="text-red-600 text-sm mt-1" />
                  </div>
                  <div>
                    <label>Swift Code</label>
                    {/* <input
                      name="swiftCode"
                      value={values.swiftCode}
                      onChange={handleChange}
                      className="w-full border rounded p-2"
                    /> */}
                    <Input id="swiftCode" type="text" placeholder={"Swift Code"} {...getFieldProps("swiftCode")} />
                    <ErrorMessage name="swiftCode" component="p" className="text-red-600 text-sm mt-1" />
                  </div>
                  {/* <div>
                  <label>Transaction ID</label>
                  <input
                    name="transactionId"
                    value={values.transactionId}
                    onChange={handleChange}
                    className="w-full border rounded p-2"
                  />
                </div> */}
                </div>
                {/* <div className="mt-4">
                <label>Notes</label>
                <textarea
                  name="notes"
                  value={values.notes}
                  onChange={handleChange}
                  className="w-full border rounded p-2"
                />
              </div> */}
              </div>
              {/* Summary Section */}
              <div className="mb-2">
                <h3 className="font-semibold text-base mb-2 text-gray-700">Summary</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <DisabledField label="Total Gross Hours" value={convertMinutesToHours(initialData?.summary?.totalGrossMinutes)} />
                  <DisabledField label="Total Effective Hours" value={convertMinutesToHours(initialData?.summary?.totalEffectiveMinutes)} />
                  <DisabledField label="Overtime Hours" value={convertMinutesToHours(values.overtimeMinutes)} />
                  <DisabledField label="Total Working Days" value={initialData?.summary?.totalWorkingDays} />
                  <DisabledField label="Total Present Days" value={initialData?.summary?.totalPresentDays} />
                  <DisabledField label="Total Leaves" value={initialData?.summary?.totalLeaves} />
                  <DisabledField label="Total Holidays" value={initialData?.summary?.totalHolidays} />
                </div>
              </div>
              {/* Earnings Section */}
              <div className="mb-2">
                <h3 className="font-semibold text-base mb-2 text-gray-700">Earnings</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <DisabledField label="Present Days Wage" value={presentDaysWage} />
                  <DisabledField label="Overtime Wage" value={overTimeWage} />
                  <DisabledField label="Hourly Wage" value={initialData?.payrollSetting?.hourlyWage} />
                  <DisabledField label="Overtime Amount" value={overtimeAmount.toFixed(2)} />
                  <DisabledField label="Unpaid Leave Cut" value={unpaidLeaveCut} />
                  {/* <DisabledField label="Tax Amount" value={taxAmount} /> */}
                  <DisabledField label="Bonus" value={values.bonus} />
                  <DisabledField label="Basic Wage" value={initialData?.payrollSetting?.basicWage} />
                  <DisabledField label="Gross Wage" value={initialData?.payrollSetting?.grossWage} />
                  <DisabledField label="Net Wage" value={initialData?.payrollSetting?.netWage} />
                  <DisabledField label="Net Salary" value={netSalary.toFixed(2)} highlight />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <Button type="button" onClick={onClose} variant="secondary">Cancel</Button>
                <Button type="submit">Release Salary</Button>
              </div>
            </form>
          </FormikProvider>

        </div>
      </div>
    </Dialog>
  );
};

export default ReleasePayslipModal;
