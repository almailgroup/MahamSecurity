import mongoose, { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Visitor, VisitorVehicle } from "../../models/visitorModel";
import { VisitorDocumentInput } from "../interface/visitor";
import { throwError } from "../handler/errorHandler";
import { createVisitorDocument, isVisitorDocumentInput } from "./visitorDocumentHelper";
import { randomBytes } from "crypto";

export async function generateUniquePassId(): Promise<string> {
  const prefix = "VS";
  const dateObj = new Date();
  const yy = String(dateObj.getFullYear()).slice(-2);
  const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
  const dd = String(dateObj.getDate()).padStart(2, "0");
  const dateStr = `${yy}${mm}${dd}`;

  const MAX_ATTEMPTS = 10;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    // Use 6 hex chars from crypto for ~16M possibilities, collision-safe
    const randomPart = randomBytes(3).toString("hex").toUpperCase();
    const passId = `${prefix}-${dateStr}-${randomPart}`;

    try {
      // Use updateOne with upsert:false — just check existence
      const existing = await Visitor.findOne({ visitorPassId: passId }).lean();
      if (!existing) {
        return passId;
      }
    } catch {
      // On any DB error, continue to next attempt
    }
  }

  // Fallback: timestamp + random to guarantee uniqueness
  const ts = Date.now().toString(36).toUpperCase();
  const rb = randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${dateStr}-${ts}${rb}`;
}


export async function resolveVisitorVehiclesForCreate(
  userId: Types.ObjectId,
  vehicles: Array<{ vehicleNo?: string; vehicleImage?: VisitorDocumentInput }>,
  session?: mongoose.ClientSession
): Promise<VisitorVehicle[]> {
  if (!Array.isArray(vehicles) || vehicles.length === 0) {
    return throwError("validation.vehicle_no_required", StatusCodes.BAD_REQUEST);
  }

  const resolvedVehicles: VisitorVehicle[] = [];
  for (const vehicle of vehicles) {
    const vehicleNo = String(vehicle?.vehicleNo ?? "").trim();

    if (!vehicleNo || !isVisitorDocumentInput(vehicle?.vehicleImage)) {
      return throwError("validation.vehicle_no_required", StatusCodes.BAD_REQUEST);
    }

    const vehicleImageId = await createVisitorDocument(userId, vehicle.vehicleImage, session);
    resolvedVehicles.push({ vehicleNo, vehicleImage: vehicleImageId });
  }

  return resolvedVehicles;
}
