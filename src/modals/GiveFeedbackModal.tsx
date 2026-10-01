"use client";

import { useState } from "react";
import { Loader } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { type AddFeedbackPayload } from "@/actions/feedbackAction";

// ─── Enums ────────────────────────────────────────────────────────────────────

export enum FeedbackRating {
    VERY_SAD = 1,
    SAD = 2,
    NEUTRAL = 3,
    HAPPY = 4,
    VERY_HAPPY = 5,
}

export enum FeedbackTopic {
    FEATURE = 1,
    SUGGESTION = 2,
    BUG = 3,
    OTHER = 4,
}

export enum FeedbackCreatedByType {
    ADMIN = 1,
    SUB_ADMIN = 2,
    COMPANY = 3,
    COMPANY_ROLE = 4,
    SITE_MANAGEMENT = 6,
    SITE_SUPERVISOR = 8,
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface FormErrors {
    topic?: string;
    rating?: string;
    description?: string;
}

interface GiveFeedbackModalProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (payload: AddFeedbackPayload) => Promise<void>;
    t: (key: string) => string;
    fixedCreatedByType?: number;
}

// ─── Static Data ──────────────────────────────────────────────────────────────

const TOPIC_OPTIONS = [
    { value: FeedbackTopic.FEATURE,    label: "Feature",    labelKey: "feedback.topic_feature" },
    { value: FeedbackTopic.SUGGESTION, label: "Suggestion", labelKey: "feedback.topic_suggestion" },
    { value: FeedbackTopic.BUG,        label: "Bug",        labelKey: "feedback.topic_bug" },
    { value: FeedbackTopic.OTHER,      label: "Other",      labelKey: "feedback.topic_other" },
];

const RATING_OPTIONS = [
    { value: FeedbackRating.VERY_SAD,   emoji: "😢", label: "Very Bad",   labelKey: "feedback.rating_very_bad" },
    { value: FeedbackRating.SAD,        emoji: "😞", label: "Bad",        labelKey: "feedback.rating_bad" },
    { value: FeedbackRating.NEUTRAL,    emoji: "😐", label: "Neutral",    labelKey: "feedback.rating_neutral" },
    { value: FeedbackRating.HAPPY,      emoji: "🙂", label: "Good",       labelKey: "feedback.rating_good" },
    { value: FeedbackRating.VERY_HAPPY, emoji: "😄", label: "Excellent",  labelKey: "feedback.rating_excellent" },
];

// ─── Helper ───────────────────────────────────────────────────────────────────

const tl = (t: (k: string) => string, key: string, fallback: string): string => {
    const result = t(key);
    return result === key ? fallback : result;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function GiveFeedbackModal({
    open,
    onClose,
    onSubmit,
    t,
    fixedCreatedByType,
}: GiveFeedbackModalProps) {
    const [topic, setTopic]             = useState<number | null>(null);
    const [rating, setRating]           = useState<number | null>(null);
    const [description, setDescription] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors]           = useState<FormErrors>({});

    const resetForm = () => {
        setTopic(null);
        setRating(null);
        setDescription("");
        setErrors({});
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    // Clear individual field error when user selects/types
    const clearError = (field: keyof FormErrors) => {
        setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const validate = (): boolean => {
        const newErrors: FormErrors = {};
        if (!topic) {
            newErrors.topic = tl(t, "feedback.select_topic", "Please select a topic");
        }
        if (!rating) {
            newErrors.rating = tl(t, "feedback.select_rating", "Please select a rating");
        }
        if (!description.trim()) {
            newErrors.description = tl(t, "feedback.enter_description", "Please enter a description");
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;

        const createdByType = fixedCreatedByType ?? null;
        if (!createdByType) return;

        setIsSubmitting(true);
        try {
            await onSubmit({ createdByType, topic: topic!, rating: rating!, description: description.trim() });
            resetForm();
            onClose();
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">

                {/* ── Header ─────────────────────────────────────────── */}
                <DialogHeader className="px-5 pt-5 pb-4 border-b border-border flex-shrink-0">
                    <div className="flex flex-col">
                        <DialogTitle className="text-base font-semibold leading-tight">
                            {tl(t, "feedback.give_feedback", "Give Feedback")}
                        </DialogTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            {tl(t, "feedback.modal_subtitle", "We'd love to hear from you")}
                        </p>
                    </div>
                </DialogHeader>

                {/* ── Body ───────────────────────────────────────────── */}
                <div className="overflow-y-auto flex-1 px-5 pb-5 pt-4 space-y-5 custom-scrollbar">

                    {/* Topic */}
                    <div className="space-y-1.5">
                        <Label className="text-sm font-medium flex items-center gap-1">
                            {tl(t, "feedback.topic", "Topic")}
                            <span className="text-destructive">*</span>
                        </Label>
                        <div className="flex flex-wrap gap-2">
                            {TOPIC_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                        setTopic(opt.value);
                                        clearError("topic");
                                    }}
                                    className={cn(
                                        "flex-1 min-w-[80px] px-3 py-2 rounded-lg border text-sm font-medium transition-all duration-150 text-center select-none",
                                        topic === opt.value
                                            ? "bg-primary/10 text-primary border-primary ring-2 ring-primary/20"
                                            : errors.topic
                                                ? "bg-muted/40 border-destructive/60 text-foreground hover:border-destructive hover:bg-muted"
                                                : "bg-muted/40 border-border text-foreground hover:border-primary/60 hover:bg-muted"
                                    )}
                                >
                                    {tl(t, opt.labelKey, opt.label)}
                                </button>
                            ))}
                        </div>
                        {errors.topic && (
                            <p className="text-xs text-destructive flex items-center gap-1 mt-1">
                                {errors.topic}
                            </p>
                        )}
                    </div>

                    {/* Rating */}
                    <div className="space-y-1.5">
                        <Label className="text-sm font-medium flex items-center gap-1">
                            {tl(t, "feedback.satisfaction", "Satisfaction")}
                            <span className="text-destructive">*</span>
                        </Label>
                        <div className="grid grid-cols-5 gap-2">
                            {RATING_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                        setRating(opt.value);
                                        clearError("rating");
                                    }}
                                    className={cn(
                                        "flex flex-col items-center gap-1.5 py-3 px-1 rounded-xl border transition-all duration-150 select-none",
                                        rating === opt.value
                                            ? "bg-primary/10 border-primary ring-2 ring-primary/25"
                                            : errors.rating
                                                ? "bg-background border-destructive/60 hover:border-destructive hover:bg-muted/50"
                                                : "bg-background border-border hover:border-primary/50 hover:bg-muted/50"
                                    )}
                                >
                                    <span className="text-2xl leading-none">{opt.emoji}</span>
                                    <span className={cn(
                                        "text-[10px] font-medium leading-tight text-center",
                                        rating === opt.value ? "text-primary" : "text-muted-foreground"
                                    )}>
                                        {tl(t, opt.labelKey, opt.label)}
                                    </span>
                                </button>
                            ))}
                        </div>
                        {errors.rating && (
                            <p className="text-xs text-destructive mt-1">
                                {errors.rating}
                            </p>
                        )}
                    </div>

                    {/* Description */}
                    <div className="space-y-1.5">
                        <Label className="text-sm font-medium flex items-center gap-1">
                            {tl(t, "feedback.description", "Description")}
                            <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            value={description}
                            onChange={(e) => {
                                setDescription(e.target.value);
                                clearError("description");
                            }}
                            placeholder={tl(t, "feedback.description_placeholder", "Write your feedback here...")}
                            className={cn(
                                "resize-none min-h-[96px]",
                                errors.description && "border-destructive focus-visible:ring-destructive/30"
                            )}
                            maxLength={300}
                        />
                        <div className="flex items-center justify-between">
                            {errors.description ? (
                                <p className="text-xs text-destructive">
                                    {errors.description}
                                </p>
                            ) : (
                                <span />
                            )}
                            <p className="text-xs text-muted-foreground">
                                {description.length}/300
                            </p>
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button onClick={handleSubmit} disabled={isSubmitting} className="w-full">
                        {isSubmitting ? (
                            <>
                                <Loader className="w-4 h-4 animate-spin mr-2" />
                                {tl(t, "general_module.submitting", "Submitting...")}
                            </>
                        ) : (
                            tl(t, "feedback.submit_feedback", "Submit Feedback")
                        )}
                    </Button>
                </DialogFooter>

            </DialogContent>
        </Dialog>
    );
}
