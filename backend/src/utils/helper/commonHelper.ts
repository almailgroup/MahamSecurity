import crypto from "crypto";
import phone from "phone";
import { Types } from "mongoose";
import { guardNumberExistsInCompany } from "./userHelper";

const GUARD_NUMBER_PREFIX = "EMP";
const GUARD_NUMBER_DIGIT_LENGTH = 6;
const GUARD_NUMBER_MAX_VALUE = 10 ** GUARD_NUMBER_DIGIT_LENGTH;
const GUARD_NUMBER_GENERATION_MAX_ATTEMPTS = 25;

// export function checkValidPhoneNumber(phoneNum: string) {
//   const phoneCheck = phone(phoneNum);
//   if (phoneCheck.isValid === false) {
//     return false;
//   } else {
//     return true;
//   }
// }


export function checkValidPhoneNumber(phoneNum: string) {
  const trimmed = typeof phoneNum === "string" ? phoneNum.trim() : "";
  if (!trimmed) return false;
  // Default phone() only allows “mobile” first-digit rules per country (e.g. KW: 5/6/9).
  // Guards may use landlines or other valid national ranges; still enforce country + length.
  const phoneCheck = phone(trimmed, { validateMobilePrefix: false });
  return phoneCheck.isValid === true;
}

// Helper function to calculate tax based on tax slabs
// export const calculateTax = (amount: number, taxSlabs: any[]): number => {
//   if (!taxSlabs || taxSlabs.length === 0) return 0;
//
//   let totalTax = 0;
//   let remainingAmount = amount;
//
//   // Sort slabs by 'from' amount to ensure correct calculation
//   const sortedSlabs = [...taxSlabs].sort((a, b) => a.slab.from - b.slab.from);
//
//   for (const slab of sortedSlabs) {
//     const slabFrom = slab.slab.from;
//     const slabTo = slab.slab.to;
//     const rate = slab.rate;
//
//     if (remainingAmount <= 0) break;
//
//     // Calculate taxable amount for this slab
//     let taxableAmount = 0;
//     if (slabTo === null) {
//       // For the highest slab (no upper limit)
//       if (remainingAmount > slabFrom) {
//         taxableAmount = remainingAmount - slabFrom;
//       }
//     } else {
//       // For slabs with upper limit
//       if (remainingAmount > slabFrom) {
//         taxableAmount = Math.min(remainingAmount - slabFrom, slabTo - slabFrom);
//       }
//     }
//
//     // Calculate tax for this slab
//     const slabTax = (taxableAmount * rate) / 100;
//     totalTax += slabTax;
//     remainingAmount -= taxableAmount;
//   }
//
//   return Math.round(totalTax * 100) / 100; // Round to 2 decimal places
// };

const formatRandomGuardNumber = (): string => {
  const randomDigits = crypto.randomInt(0, GUARD_NUMBER_MAX_VALUE);
  return `${GUARD_NUMBER_PREFIX}${String(randomDigits).padStart(GUARD_NUMBER_DIGIT_LENGTH, "0")}`;
};

/** Company-scoped unique guard number: EMP + 6 random digits (checked via User.companyId). */
export const generateUniqueNumber = async (
  companyId: string | Types.ObjectId
): Promise<string> => {
  for (let attempt = 0; attempt < GUARD_NUMBER_GENERATION_MAX_ATTEMPTS; attempt += 1) {
    const candidate = formatRandomGuardNumber();
    const exists = await guardNumberExistsInCompany(companyId, candidate);
    if (!exists) {
      return candidate;
    }
  }

  throw new Error("Unable to generate a unique guard employee number. Please try again.");
};