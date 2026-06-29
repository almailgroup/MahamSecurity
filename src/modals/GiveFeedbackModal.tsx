"use client";

import { useState } from "react";
import { Loader, MessageSquarePlus } from "lucide-react";
import { toast } from "react-toastify";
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

// ─── Enums (matching backend schema) ─────────────────────────────────────────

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
    SUPERVISOR = 4,
    SITE = 8,
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface GiveFeedbackModalProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (payload: AddFeedbackPayload) => Promise<void>;
    t: (key: string) => string;
    /** Pre-set createdByType — hides the user type selector (for company/site portals) */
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
    { value: FeedbackRating.VERY_SAD,   emoji: "😢", label: "Very Sad",   labelKey: "feedback.rating_very_sad" },
    { value: FeedbackRating.SAD,        emoji: "😞", label: "Sad",        labelKey: "feedback.rating_sad" },
    { value: FeedbackRating.NEUTRAL,    emoji: "😐", label: "Neutral",    labelKey: "feedback.rating_neutral" },
    { value: FeedbackRating.HAPPY,      emoji: "🙂", label: "Happy",      labelKey: "feedback.rating_happy" },
    { value: FeedbackRating.VERY_HAPPY, emoji: "😄", label: "Very Happy", labelKey: "feedback.rating_very_happy" },
];

// ─── Helper ───────────────────────────────────────────────────────────────────

const tl = (t: (k: string) => string, key: string, fallback: string): string => {
    const result = t(key);
    // i18n returns the key itself when translation is missing — fall back to English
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
    const [createdByType, setCreatedByType] = useState<number | null>(
        fixedCreatedByType ?? null
    );
    const [topic, setTopic]             = useState<number | null>(null);
    const [rating, setRating]           = useState<number | null>(null);
    const [description, setDescription] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const resetForm = () => {
        setCreatedByType(fixedCreatedByType ?? null);
        setTopic(null);
        setRating(null);
        setDescription("");
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    const handleSubmit = async () => {
        if (!createdByType) {
            toast.error(tl(t, "feedback.select_user_type", "Please select a user type"));
            return;
        }
        if (!topic) {
            toast.error(tl(t, "feedback.select_topic", "Please select a topic"));
            return;
        }
        if (!rating) {
            toast.error(tl(t, "feedback.select_rating", "Please select a rating"));
            return;
        }
        if (!description.trim()) {
            toast.error(tl(t, "feedback.enter_description", "Please enter a description"));
            return;
        }

        setIsSubmitting(true);
        try {
            await onSubmit({ createdByType, topic, rating, description: description.trim() });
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
                    <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <MessageSquarePlus className="w-5 h-5 text-primary" />
                        </span>
                        <div>
                            <DialogTitle className="text-base font-semibold leading-tight">
                                {tl(t, "feedback.give_feedback", "Give Feedback")}
                            </DialogTitle>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                {tl(t, "feedback.description_placeholder", "We'd love to hear from you")}
                            </p>
                        </div>
                    </div>
                </DialogHeader>

                {/* ── Body ───────────────────────────────────────────── */}
                <div className="overflow-y-auto flex-1 px-5 pb-5 pt-4 space-y-5 custom-scrollbar">

                    {/* User Type — hidden when fixedCreatedByType is set */}
                    {/* {!fixedCreatedByType && (
                        <div className="space-y-2">
                            <Label className="text-sm font-medium flex items-center gap-1">
                                {tl(t, "feedback.select_user_type_label", "User Type")}
                                <span className="text-destructive">*</span>
                            </Label>
                            <div className="flex flex-wrap gap-2">
                                {USER_TYPE_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setCreatedByType(opt.value)}
                                        className={cn(
                                            "px-3.5 py-1.5 rounded-lg border text-sm font-medium transition-all duration-150 select-none",
                                            createdByType === opt.value
                                                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                                : "bg-muted/40 border-border text-foreground hover:border-primary/60 hover:bg-muted"
                                        )}
                                    >
                                        {tl(t, opt.labelKey, opt.label)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )} */}

                    {/* Topic */}
                    <div className="space-y-2">
                        <Label className="text-sm font-medium flex items-center gap-1">
                            {tl(t, "feedback.topic", "Topic")}
                            <span className="text-destructive">*</span>
                        </Label>
                        <div className="flex flex-wrap gap-2">
                            {TOPIC_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setTopic(opt.value)}
                                    className={cn(
                                        "flex-1 min-w-[80px] px-3 py-2 rounded-lg border text-sm font-medium transition-all duration-150 text-center select-none",
                                        topic === opt.value
                                            ? "bg-primary/10 text-primary border-primary ring-2 ring-primary/20"
                                            : "bg-muted/40 border-border text-foreground hover:border-primary/60 hover:bg-muted"
                                    )}
                                >
                                    {tl(t, opt.labelKey, opt.label)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Rating */}
                    <div className="space-y-2">
                        <Label className="text-sm font-medium flex items-center gap-1">
                            {tl(t, "feedback.rating", "Rating")}
                            <span className="text-destructive">*</span>
                        </Label>
                        <div className="grid grid-cols-5 gap-2">
                            {RATING_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setRating(opt.value)}
                                    className={cn(
                                        "flex flex-col items-center gap-1.5 py-3 rounded-xl border transition-all duration-150 select-none",
                                        rating === opt.value
                                            ? "bg-primary/10 border-primary ring-2 ring-primary/25"
                                            : "bg-background border-border hover:border-primary/50 hover:bg-muted/50"
                                    )}
                                >
                                    <span className="text-2xl leading-none">{opt.emoji}</span>
                                    <span className={cn(
                                        "text-[10px] font-medium leading-tight text-center px-1",
                                        rating === opt.value ? "text-primary" : "text-muted-foreground"
                                    )}>
                                        {tl(t, opt.labelKey, opt.label)}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                        <Label className="text-sm font-medium flex items-center gap-1">
                            {tl(t, "feedback.description", "Description")}
                            <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder={tl(t, "feedback.description_placeholder", "Write your feedback here...")}
                            className="resize-none min-h-[96px]"
                            maxLength={300}
                        />
                        <p className="text-xs text-muted-foreground text-right">
                            {description.length}/300
                        </p>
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
