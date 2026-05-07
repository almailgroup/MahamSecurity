import { complain } from "../../models/complainModel";

export async function generateNextComplainNumber(): Promise<string> {
  const docs = await complain
    .find({ complainNumber: { $regex: /^COM_\d+$/ } })
    .select("complainNumber")
    .lean();

  let max = 0;
  for (const d of docs) {
    const n = parseInt(String(d.complainNumber).replace(/^COM_/, ""), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }

  return `COM_${max + 1}`;
}
