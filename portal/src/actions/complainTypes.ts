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
    reply?: string | null;
    assignmentNotes?: string | null;
    createdAt: string;
}

export enum ComplainStatus {
    PENDING = 0,
    IN_PROGRESS = 1,
    RESOLVED = 2,
    CLOSED = 3,
}

export enum ComplainReviewStatus {
    PENDING_REVIEW = 0,
    APPROVED = 1,
    ESCALATED = 2,
}

export interface ComplainPayload {
    _id: string;
    subject: string;
    description: string;
    status: number;
    reviewStatus?: number;
    priority?: number;
    reply: string | null;
    createdAt: string;
    updatedAt: string;
    complainType?: number;
    assignType?: number | null;
    assignToRoleId?: string | null;
    assignToSiteManagementId?: string | null;
    assignToSiteSupervisorId?: string | null;
    defaultSiteManagementId?: string | null;
    assignToUserIds?: string[];
    assignedTo?: string | null;
    assignToRoleData?: { roleName?: string } | null;
    assignToSiteManagementData?: { name?: string } | null;
    assignToSiteSupervisorData?: { name?: string } | null;
    assignToUsersData?: { _id: string; name: string }[];
    assignmentNotes?: string | null;
    canReply?: boolean;
    canReassign?: boolean;
    canApprove?: boolean;
    companyViewOnly?: boolean;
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
    reviewStatus?: string;
    priority?: string;
    siteId?: string;
    complainType?: number;
    /** SITE_MANAGEMENT (6) or SITE_SUPERVISOR (8) — company site complain split */
    creatorUserType?: number;
    /** Site Management / Site Supervisor: own | assigned */
    listScope?: "own" | "assigned";
    fromDate?: string;
    toDate?: string;
}

export enum ComplainType {
    GUARD = 1,
    /** Site Management complaints (legacy value was `SITE = 2`). */
    SITE_MANAGEMENT = 2,
    SITE_SUPERVISOR = 3,
}

/** Who a complaint is assigned to after company approval (matches backend ComplainAssignType). */
export enum ComplainAssignType {
    ROLE = 4,
    /** Assign to a Site Supervisor user id. */
    SITE_SUPERVISOR = 8,
    /** Assign to a Site Management user id. */
    SITE_MANAGER = 6,
}

/** Site Management or Site Supervisor complain (excludes employee/guard). */
export const isSiteSideComplainType = (complainType?: number | null): boolean =>
    complainType === ComplainType.SITE_MANAGEMENT ||
    complainType === ComplainType.SITE_SUPERVISOR;

export enum ComplainPriority {
    LOW = 1,
    MEDIUM = 2,
    HIGH = 3,
    URGENT = 4,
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
    assignToRoleId: string;
    priority: number;
    complainDocument?: Attachment[];
}

export interface EditComplainPayload {
    complainId: string;
    subject: string;
    description: string;
    assignToRoleId?: string;
    priority?: number;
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

export interface ApproveComplainPayload {
    complainId: string;
    assignType?: number;
    assignTo?: string;
    assignToUserIds?: string[];
    assignmentNotes?: string;
}

export interface ReassignComplainPayload {
    complainId: string;
    assignType: number;
    assignTo?: string;
    assignToUserIds?: string[];
    assignmentNotes?: string;
}

export interface ComplainRoleOption {
    _id: string;
    roleName: string;
    hasComplainPermission?: boolean;
}

export interface ComplainRoleUserOption {
    _id: string;
    name: string;
    email?: string;
    mobile?: string;
    profileImage?: string | null;
}
