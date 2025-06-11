import phone from "phone";
import { Guard } from "../../models/guardModel";
import moment from "moment";

export function checkValidPhoneNumber(phoneNum: string) {
  const phoneCheck = phone(phoneNum);
  if (phoneCheck.isValid === false) {
    return false;
  } else {
    return true;
  }
}

// Helper function to calculate tax based on tax slabs
export const calculateTax = (amount: number, taxSlabs: any[]): number => {
  if (!taxSlabs || taxSlabs.length === 0) return 0;

  let totalTax = 0;
  let remainingAmount = amount;

  // Sort slabs by 'from' amount to ensure correct calculation
  const sortedSlabs = [...taxSlabs].sort((a, b) => a.slab.from - b.slab.from);

  for (const slab of sortedSlabs) {
    const slabFrom = slab.slab.from;
    const slabTo = slab.slab.to;
    const rate = slab.rate;

    if (remainingAmount <= 0) break;

    // Calculate taxable amount for this slab
    let taxableAmount = 0;
    if (slabTo === null) {
      // For the highest slab (no upper limit)
      if (remainingAmount > slabFrom) {
        taxableAmount = remainingAmount - slabFrom;
      }
    } else {
      // For slabs with upper limit
      if (remainingAmount > slabFrom) {
        taxableAmount = Math.min(remainingAmount - slabFrom, slabTo - slabFrom);
      }
    }

    // Calculate tax for this slab
    const slabTax = (taxableAmount * rate) / 100;
    totalTax += slabTax;
    remainingAmount -= taxableAmount;
  }

  return Math.round(totalTax * 100) / 100; // Round to 2 decimal places
};

export const generateUniqueNumber = async (
  prefix: string = "GRD",
): Promise<string> => {
  const lastEntry = await Guard
    .findOne({ guardNumber: { $regex: `^${prefix}` } }) 
    .sort({ createdAt: -1 })
    .lean();

  if (!lastEntry || !lastEntry.guardNumber) {
    return `${prefix}${moment().format('YYMM')}001`;
  }

  const lastNumber = parseInt(lastEntry.guardNumber.slice(-3), 10);
  const newNumber = lastNumber + 1;
  return `${prefix}${moment().format('YYMM')}${String(newNumber).padStart(3, "0")}`;
};