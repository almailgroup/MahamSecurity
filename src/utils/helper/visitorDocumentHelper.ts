import mongoose, { Types } from "mongoose";
import { Document, UserDocumentType } from "../../models/documentModel";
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

function normalizeDocumentId(documentId: unknown): Types.ObjectId {
  if (documentId instanceof Types.ObjectId) {
    return documentId;
  }
  return new Types.ObjectId(String(documentId));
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
    return normalizeDocumentId(documentId);
  }

  const [documentId] = await uploadHelper.createDocuments(
    [mapVisitorDocumentForCreate(document)],
    userId,
    UserDocumentType.VISITOR
  );
  return normalizeDocumentId(documentId);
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
    return documentIds.map(normalizeDocumentId);
  }

  const documentIds = await uploadHelper.createDocuments(
    documents.map(mapVisitorDocumentForCreate),
    userId,
    UserDocumentType.VISITOR
  );
  return documentIds.map(normalizeDocumentId);
}

export async function removeVisitorDocuments(
  userId: Types.ObjectId,
  documentIds: string[],
  session?: mongoose.ClientSession
): Promise<void> {
  if (!documentIds.length) {
    return;
  }

  // Find all documents targeted for deletion
  const query = Document.find({
    _id: { $in: documentIds.map(id => new mongoose.Types.ObjectId(id)) },
    user: userId,
    type: UserDocumentType.VISITOR,
    isDeleted: 0,
  });
  if (session) {
    query.session(session);
  }
  const docsToDelete = await query;

  const deletePhysicalIds: string[] = [];
  const skipS3Ids: string[] = [];

  for (const doc of docsToDelete) {
    // Check if any other active (non-deleted) document references the same fileUrl/S3 key
    const checkQuery = Document.findOne({
      _id: { $nin: documentIds.map(id => new mongoose.Types.ObjectId(id)) },
      fileUrl: doc.fileUrl,
      isDeleted: 0,
    });
    if (session) {
      checkQuery.session(session);
    }
    const duplicateReferencedDoc = await checkQuery;

    if (duplicateReferencedDoc) {
      // Another active document references this S3 URL, so skip physical S3 delete
      skipS3Ids.push(String(doc._id));
    } else {
      // No other active document references this URL, safe to delete from S3
      deletePhysicalIds.push(String(doc._id));
    }
  }

  // 1. For documents safe to delete from S3, perform hard S3 delete + DB soft-delete
  if (deletePhysicalIds.length > 0) {
    if (session) {
      await uploadHelper.removeDocumentsWithSession(
        deletePhysicalIds,
        userId.toString(),
        UserDocumentType.VISITOR,
        session
      );
    } else {
      await uploadHelper.removeDocuments(deletePhysicalIds, userId.toString(), UserDocumentType.VISITOR);
    }
  }

  // 2. For documents still referenced elsewhere, only update DB reference (isDeleted: 1) without S3 delete
  if (skipS3Ids.length > 0) {
    const updateQuery = Document.updateMany(
      { _id: { $in: skipS3Ids.map(id => new mongoose.Types.ObjectId(id)) } },
      { $set: { isDeleted: 1 } }
    );
    if (session) {
      updateQuery.session(session);
    }
    await updateQuery;
  }
}
