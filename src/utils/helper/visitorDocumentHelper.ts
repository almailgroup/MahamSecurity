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
  document: VisitorDocumentInput,
  session?: mongoose.ClientSession
): Promise<Types.ObjectId> {
  if (session) {
    const [documentId] = await uploadHelper.createDocumentsWithSession(
      [mapVisitorDocumentForCreate(document)],
      userId,
      UserDocumentType.VISITOR,
      session
    );
    return documentId;
  }
  
  const [documentId] = await uploadHelper.createDocuments(
    [mapVisitorDocumentForCreate(document)],
    userId,
    UserDocumentType.VISITOR
  );
  return documentId;
}

export async function createVisitorDocuments(
  userId: Types.ObjectId,
  documents: VisitorDocumentInput[],
  session?: mongoose.ClientSession
): Promise<Types.ObjectId[]> {
  if (!documents || documents.length === 0) {
    return [];
  }

  if (session) {
    const documentIds = await uploadHelper.createDocumentsWithSession(
      documents.map(mapVisitorDocumentForCreate),
      userId,
      UserDocumentType.VISITOR,
      session
    );
    return documentIds;
  }

  const documentIds = await uploadHelper.createDocuments(
    documents.map(mapVisitorDocumentForCreate),
    userId,
    UserDocumentType.VISITOR
  );
  return documentIds;
}

export async function removeVisitorDocuments(
  userId: Types.ObjectId,
  documentIds: string[],
  session?: mongoose.ClientSession
): Promise<void> {
  if (!documentIds.length) {
    return;
  }

  if (session) {
    await uploadHelper.removeDocumentsWithSession(
      documentIds,
      userId.toString(),
      UserDocumentType.VISITOR,
      session
    );
    return;
  }

  await uploadHelper.removeDocuments(documentIds, userId.toString(), UserDocumentType.VISITOR);
}
