/** Shared complain types & enum — not a server module (safe to import from client). */

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1;
}

export interface User {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage: string | null;
    userType: number;
}

export interface Document {
    _id: string;
    name: string;
    type: number;
    fileUrl: string;
    fileType: string;
    fileSize: number;
    thumbnail: string | null;
}

export interface ComplainHistoryItem {
    actionBy: { user: string | null; userType: number | null; name: string | null };
    actionAssign: { user: string | null; userType: number | null; name: string | null };
    fromStatus: number | null;
    toStatus: number | null;
    action: string;
    createdAt: string;
}

export interface ComplainPayload {
    _id: string;
    subject: string;
    description: string;
    status: number;
    reply: string | null;
    createdAt: string;
    updatedAt: string;
    user: User;
    documents: Document[];
    replyDocuments: Document[];
    history?: ComplainHistoryItem[];
}

export interface ComplainListPayload {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    siteId?: string;
    complainType?: number;
}

export enum ComplainType {
    GUARD = 1,
    SITE = 2,
}

export interface Attachment {
    name: string;
    size: number;
    type: string;
    path: string;
    thumbnail: string | null;
}

export interface AddComplainPayload {
    subject: string;
    description: string;
    complainDocument?: Attachment[];
}

export interface EditComplainPayload {
    complainId: string;
    subject: string;
    description: string;
    complainDocument?: Attachment[];
    removecomplainDocument?: string[];
}

export interface ReplyComplainPayload {
    complainId: string;
    status: number;
    reply: string;
    replyDocument?: Attachment[];
    removereplyDocument?: string[];
}
