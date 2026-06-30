import { z } from "zod";
import { Request } from "express";
import { FeedbackRating, FeedbackTopic } from "../../enum";

const ratingValues = Object.values(FeedbackRating).filter(
    (v) => typeof v === "number"
) as number[];

const topicValues = Object.values(FeedbackTopic).filter(
    (v) => typeof v === "number"
) as number[];

export const feedbackCreteAndUpdateValidator = (req: Request) =>
    z.object({
        rating: z
            .number({ required_error: req.t("feedback.rating_required") })
            .refine((v) => ratingValues.includes(v), {
                message: req.t("feedback.rating_invalid"),
            }),
        topic: z
            .number({ required_error: req.t("feedback.topic_required") })
            .refine((v) => topicValues.includes(v), {
                message: req.t("feedback.topic_invalid"),
            }),
        description: z
            .string()
            .max(300, req.t("feedback.description_max"))
            .optional(),
    });

export default {
    feedbackCreteAndUpdateValidator,
};
