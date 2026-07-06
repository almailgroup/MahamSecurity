import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Visitor, VisitorVehicle } from "../../models/visitorModel";
import { VisitorDocumentInput } from "../interface/visitor";
import { throwError } from "../handler/errorHandler";
import { createVisitorDocument, isVisitorDocumentInput } from "./visitorDocumentHelper";

export async function generateUniquePassId(): Promise<string> {
  const prefix = "VS";
  const dateObj = new Date();
  const yy = String(dateObj.getFullYear()).slice(-2);
  const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
  const dd = String(dateObj.getDate()).padStart(2, "0");
  const dateStr = `${yy}${mm}${dd}`;

  let passId = "";
  let isUnique = false;

  while (!isUnique) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    passId = `${prefix}-${dateStr}-${randomNum}`;

    const existing = await Visitor.findOne({ visitorPassId: passId });
    if (!existing) {
      isUnique = true;
    }
  }

  return passId;
}


export async function resolveVisitorVehiclesForCreate(
  userId: Types.ObjectId,
  vehicles: Array<{ vehicleNo?: string; vehicleImage?: VisitorDocumentInput }>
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

    const vehicleImageId = await createVisitorDocument(userId, vehicle.vehicleImage);
    resolvedVehicles.push({ vehicleNo, vehicleImage: vehicleImageId });
  }

  return resolvedVehicles;
}

export async function resolveVisitorVehiclesForUpdate(
  userId: Types.ObjectId,
  vehicles: Array<{ vehicleNo?: string; vehicleImage?: VisitorDocumentInput }>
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

    const vehicleImageId = await createVisitorDocument(userId, vehicle.vehicleImage);
    resolvedVehicles.push({ vehicleNo, vehicleImage: vehicleImageId });
  }

  return resolvedVehicles;
}
