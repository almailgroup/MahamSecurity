import mongoose, { Types } from "mongoose";
import { UserDocumentType } from "../../models/documentModel";
import uploadHelper from "./uploadHelper";
import { VisitorDocumentInput } from "../interface/visitor";

export function isObjectIdString(value: string): boolean {
  return mongoose.Types.ObjectId.isValid(value) && String(new mongoose.Types.ObjectId(value)) === value;
}

export function isVisitorDocumentInput(value: unknown): value is VisitorDocumentInput {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as VisitorDocumentInput).fileUrl === "string" &&
    (value as VisitorDocumentInput).fileUrl.trim().length > 0
  );
}

export function mapVisitorDocumentForCreate(doc: VisitorDocumentInput) {
  return {
    name: doc.name,
    path: doc.fileUrl,
    type: doc.fileType,
    size: doc.fileSize,
    thumbnail: doc.thumbnail ?? undefined,
  };
}

export async function createVisitorDocument(
  userId: Types.ObjectId,
  document: VisitorDocumentInput
): Promise<Types.ObjectId> {
  const [documentId] = await uploadHelper.createDocuments(
    [mapVisitorDocumentForCreate(document)],
    userId,
    UserDocumentType.VISITOR
  );

  return documentId;
}

export async function removeVisitorDocuments(
  userId: Types.ObjectId,
  documentIds: string[]
): Promise<void> {
  if (!documentIds.length) {
    return;
  }

  await uploadHelper.removeDocuments(documentIds, userId.toString(), UserDocumentType.VISITOR);
}
