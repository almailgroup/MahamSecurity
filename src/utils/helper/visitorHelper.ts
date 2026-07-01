import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { VisitorVehicle } from "../../models/visitorModel";
import { VisitorDocumentInput } from "../interface/visitor";
import { throwError } from "../handler/errorHandler";
import { createVisitorDocument, isVisitorDocumentInput } from "./visitorDocumentHelper";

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
