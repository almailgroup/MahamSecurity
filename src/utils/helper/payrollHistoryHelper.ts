import { PayrollHistory } from "../../models/payrollHistoryModel";

/**
 * Checks if the update data differs from the existing payroll setting.
 */
export const hasPayrollChanged = (oldSetting: any, updateData: any, newBankDetails: any): boolean => {
  const fieldsToCompare = [
    "basicWage",
    "grossWage",
    "netWage",
    "pfContribution",
    "pfContributionType",
    "notes",
  ];

  for (const field of fieldsToCompare) {
    if (updateData[field] !== undefined && updateData[field] !== null) {
      if (oldSetting[field] !== updateData[field]) {
        return true;
      }
    }
  }

  // Compare effectedDate (dates might be Date objects, ISO strings, or null)
  if (updateData.effectedDate !== undefined && updateData.effectedDate !== null) {
    const oldTime = oldSetting.effectedDate ? new Date(oldSetting.effectedDate).getTime() : 0;
    const newTime = new Date(updateData.effectedDate).getTime();
    if (oldTime !== newTime) {
      return true;
    }
  }

  // Compare bankDetails
  if (newBankDetails) {
    const oldBank = oldSetting.bankDetails || {};
    if (
      String(newBankDetails.accountNumber || "") !== String(oldBank.accountNumber || "") ||
      String(newBankDetails.accountHolderName || "") !== String(oldBank.accountHolderName || "") ||
      String(newBankDetails.bankName || "") !== String(oldBank.bankName || "") ||
      String(newBankDetails.swiftCode || "") !== String(oldBank.swiftCode || "")
    ) {
      return true;
    }
  }

  return false;
};

/**
 * Creates and saves a new PayrollHistory entry with the current (previous) details.
 */
export const createPayrollHistoryEntry = async (oldSetting: any) => {
  const d = oldSetting.effectedDate ? new Date(oldSetting.effectedDate) : new Date();
  const startOfMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));

  const history = new PayrollHistory({
    payrollSetting: oldSetting._id,
    assigneeId: oldSetting.assigneeId,
    company: oldSetting.company,
    basicWage: oldSetting.basicWage,
    grossWage: oldSetting.grossWage,
    netWage: oldSetting.netWage,
    pfContribution: oldSetting.pfContribution,
    pfContributionType: oldSetting.pfContributionType,
    bankDetails: {
      accountNumber: oldSetting.bankDetails?.accountNumber || "",
      accountHolderName: oldSetting.bankDetails?.accountHolderName || "",
      bankName: oldSetting.bankDetails?.bankName || "",
      swiftCode: oldSetting.bankDetails?.swiftCode || "",
    },
    notes: oldSetting.notes,
    effectedDate: startOfMonth,
  });
  await history.save();
};
