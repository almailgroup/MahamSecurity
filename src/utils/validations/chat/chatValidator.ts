import mongoose from "mongoose";
import { z } from "zod";
import { MessageType } from "../../enum";

/** Max characters for a single peer-chat text message (send / edit / reply). */
export const CHAT_MESSAGE_MAX_LENGTH = 2000;

const objectIdString = z
    .string()
    .min(1, { message: "chat.invalid_payload" })
    .refine(
        (val) => mongoose.Types.ObjectId.isValid(val) && String(val).length === 24,
        { message: "chat.invalid_payload" }
    );

const toOptionalPositiveInt = (value: unknown) => {
    if (value === "" || value === null || value === undefined) return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? n : value;
};

const paginationSchema = z.object({
    search: z.string().optional(),
    page: z.preprocess(
        toOptionalPositiveInt,
        z.number().int().positive().optional()
    ),
    limit: z.preprocess(
        toOptionalPositiveInt,
        z.number().int().positive().max(100).optional()
    ),
});

const mediaItemSchema = z.object({
    media: z.string().min(1, { message: "chat.invalid_payload" }),
    name: z.string().min(1, { message: "chat.invalid_payload" }),
    thumbnail: z.string().nullable().optional(),
    caption: z.string().optional(),
});

/** User-sendable types only (SYSTEM is server-generated). */
const messageTypeValues = Object.values(MessageType).filter(
    (v): v is number => typeof v === "number" && v !== MessageType.SYSTEM
);

const messageDataSchema = z
    .object({
        msg: z
            .string()
            .max(CHAT_MESSAGE_MAX_LENGTH, { message: "chat.msg_too_long" })
            .optional(),
        msgType: z.preprocess(
            (value) => {
                if (value === "" || value === null || value === undefined) return value;
                const n = Number(value);
                return Number.isFinite(n) ? n : value;
            },
            z.number().refine((v) => messageTypeValues.includes(v), {
                message: "chat.invalid_msg_type",
            })
        ),
        media: z.array(mediaItemSchema).optional(),
        latitude: z.number().finite().optional(),
        longitude: z.number().finite().optional(),
    })
    .superRefine((data, ctx) => {
        if (data.msgType === MessageType.LOCATION) {
            const lat = data.latitude;
            const lng = data.longitude;
            if (lat == null || lng == null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "chat.invalid_payload",
                    path: ["latitude"],
                });
            }
            return;
        }
        const hasText = Boolean(data.msg?.trim());
        const hasMedia = Array.isArray(data.media) && data.media.length > 0;
        if (!hasText && !hasMedia) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "chat.message_required",
                path: ["msg"],
            });
        }
    });

export const chatGetContactsSchema = paginationSchema;
export const chatGetInboxSchema = z.object({
    search: z.string().optional(),
    page: z.preprocess(
        toOptionalPositiveInt,
        z.number().int().positive().optional()
    ),
    limit: z.preprocess(
        toOptionalPositiveInt,
        z.number().int().positive().max(100).optional()
    ),
});

export const chatCommonIdSchema = z.object({
    commonId: z.string().min(1, { message: "chat.common_id_required" }),
});

export const chatGetMessagesSchema = z.object({
    commonId: z.string().min(1, { message: "chat.common_id_required" }),
    page: z.preprocess(
        toOptionalPositiveInt,
        z.number().int().positive().optional()
    ),
    limit: z.preprocess(
        toOptionalPositiveInt,
        z.number().int().positive().max(100).optional()
    ),
});

export const chatSendSchema = z
    .object({
        to: objectIdString.optional(),
        commonId: z.string().optional(),
        messageData: messageDataSchema,
        replyMsgId: objectIdString.nullable().optional(),
    })
    .superRefine((data, ctx) => {
        if (!data.to && !data.commonId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "chat.invalid_payload",
                path: ["to"],
            });
        }
    });

export const chatReplySchema = z
    .object({
        to: objectIdString.optional(),
        commonId: z.string().optional(),
        messageData: messageDataSchema,
        replyMsgId: objectIdString,
    })
    .superRefine((data, ctx) => {
        if (!data.to && !data.commonId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "chat.invalid_payload",
                path: ["to"],
            });
        }
    });

export const chatCreateGroupSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, { message: "chat.group_name_required" })
        .min(3, { message: "chat.group_name_min" })
        .max(100, { message: "chat.group_name_max" }),
    description: z.string().trim().max(500).optional().nullable(),
    image: z.string().trim().max(500).optional().nullable(),
    memberIds: z
        .array(objectIdString)
        .min(1, { message: "chat.group_min_members" }),
});

export const chatUpdateGroupSchema = z.object({
    commonId: z.string().min(1, { message: "chat.common_id_required" }),
    name: z
        .string()
        .trim()
        .min(1, { message: "chat.group_name_required" })
        .min(3, { message: "chat.group_name_min" })
        .max(100, { message: "chat.group_name_max" }),
    description: z.string().trim().max(500).optional().nullable(),
    image: z.string().trim().max(500).optional().nullable(),
});

export const chatGroupEligibleContactsSchema = paginationSchema;

export const chatAddGroupMembersSchema = z.object({
    commonId: z.string().min(1, { message: "chat.common_id_required" }),
    memberIds: z
        .array(objectIdString)
        .min(1, { message: "chat.group_min_members" }),
});

export const chatRemoveGroupMemberSchema = z.object({
    commonId: z.string().min(1, { message: "chat.common_id_required" }),
    memberId: objectIdString,
});

export const chatGroupCommonIdSchema = chatCommonIdSchema;

export const chatEditSchema = z.object({
    messageId: objectIdString,
    msg: z
        .string()
        .min(1, { message: "chat.message_required" })
        .max(CHAT_MESSAGE_MAX_LENGTH, { message: "chat.msg_too_long" }),
});

export const chatDeleteMessageSchema = z.object({
    messageId: objectIdString,
});

export type ChatParseOk<T> = { success: true; data: T };
export type ChatParseErr = { success: false; error: string };
export type ChatParseResult<T> = ChatParseOk<T> | ChatParseErr;

export function parseChatPayload<S extends z.ZodTypeAny>(
    schema: S,
    data: unknown
): ChatParseResult<z.infer<S>> {
    const result = schema.safeParse(data ?? {});
    if (!result.success) {
        const first = result.error.issues[0];
        const msg = first?.message || "chat.invalid_payload";
        return {
            success: false,
            error: msg.startsWith("chat.") ? msg : "chat.invalid_payload",
        };
    }
    return { success: true, data: result.data };
}

export default {
    chatGetContactsSchema,
    chatGetInboxSchema,
    chatCommonIdSchema,
    chatGetMessagesSchema,
    chatSendSchema,
    chatReplySchema,
    chatEditSchema,
    chatDeleteMessageSchema,
    chatCreateGroupSchema,
    chatUpdateGroupSchema,
    chatGroupEligibleContactsSchema,
    chatAddGroupMembersSchema,
    chatRemoveGroupMemberSchema,
    chatGroupCommonIdSchema,
    parseChatPayload,
};
