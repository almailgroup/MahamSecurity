export enum DeliveryOrigin {
    WALK_IN = 1,
    EXPECTED = 2,
}

export enum DeliveryStatus {
    WAITING_FOR_GUARD = 1,
    EXPECTED = 2,
    RECEIVED = 3,
    APPROVED = 4,
    COMPLETED = 5,
}

export enum DeliveryActivityAction {
    CREATED = 1,
    ACCEPTED = 2,
    REMINDED = 3,
    RECEIVED = 4,
    APPROVED = 5,
    COMPLETED = 6,
    ASSIGNED = 7,
}

export interface DeliveryFile {
    name?: string;
    type?: string;
    fileUrl: string;
    size?: string | number;
    thumbnail?: string | null;
}

export interface DeliveryUserRef {
    _id?: string;
    name?: string;
}

export interface DeliveryActivity {
    action: number;
    comment?: string;
    documents?: DeliveryFile[];
    createdAt?: string;
    actorType?: number;
    actorId?: DeliveryUserRef | string;
}

export interface DeliveryRecord {
    _id: string;
    origin: number;
    deliveryType?: { _id?: string; title?: string } | string | null;
    status: number;
    comment?: string;
    expectedAt?: string | null;
    createdAt?: string;
    documents?: DeliveryFile[];
    activities?: DeliveryActivity[];
    guardId?: DeliveryUserRef | string | null;
    siteManagementId?: DeliveryUserRef | string | null;
    createdById?: DeliveryUserRef | string | null;
    reminderCount?: number;
}
