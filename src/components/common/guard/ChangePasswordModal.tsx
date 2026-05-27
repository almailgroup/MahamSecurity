"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff, Loader } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    changePasswordGuardSite,
    getProfile,
    google2faVerify,
    type ChangePasswordGuardSitePayload,
} from "@/actions/authAction";
import { toast } from "react-toastify";
import { z } from "zod";
import CustomInputOtp from "@/components/ui/custom-input-otp";
import { useFormik, FormikProvider } from "formik";
import { useRouter, useParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import Loading2 from "../loader2";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
    userId: string;
    userName: string;
    userType: "guard" | "site" | "supervisor" | "subadmin";
    t: (key: string) => string;
    userGoogle2faStatus: number;
    onRefreshUserData?: () => void;
}

const normalize2faStatus = (status: unknown): number => {
    const value = Number(status);
    return value === 1 ? 1 : 2;
};

const ChangePasswordModal = ({
    isOpen,
    onClose,
    userId,
    userName,
    userType,
    t,
    userGoogle2faStatus,
    onRefreshUserData,
}: ChangePasswordModalProps) => {
    const router = useRouter();
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const useStore = useAuthStore();
    const { updateAdminData } = useStore();
    const [step, setStep] = useState<"loading" | "2fa-check" | "2fa-required" | "password">("loading");
    const [currentGoogle2faStatus, setCurrentGoogle2faStatus] = useState(userGoogle2faStatus);
    const [isCheckingStatus, setIsCheckingStatus] = useState(false);
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});

    const i18nPrefix =
        userType === "supervisor" ? "supervisor" : 
        userType === "site" ? "site" : 
        userType === "subadmin" ? "subadmin" : 
        "guard_module";

    // For subadmin, site, and supervisor, use guard_module as fallback since translations might not exist
    // Only guard_module has all the required translation keys
    const translationPrefix = "guard_module";

    const apply2faStatus = (status: number) => {
        setCurrentGoogle2faStatus(status);
        setStep(status === 1 ? "2fa-check" : "2fa-required");
    };

    const resetFormState = () => {
        setNewPassword("");
        setConfirmPassword("");
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setErrors({});
        setStep("loading");
    };


    useEffect(() => {
        if (!isOpen) {
            setStep("loading");
            return;
        }

        let cancelled = false;

        const fetchFreshUserData = async () => {
            setIsCheckingStatus(true);
            setStep("loading");

            try {
                const profileResponse = await getProfile();

                if (cancelled) return;

                if (profileResponse?.status === 2 || !profileResponse?.data) {
                    apply2faStatus(normalize2faStatus(userGoogle2faStatus));
                    return;
                }

                const fresh2faStatus = normalize2faStatus(profileResponse.data.google2faStatus);
                setCurrentGoogle2faStatus(fresh2faStatus);
                
                // Check if 2FA is in an inconsistent state (enabled but no secret)
                if (profileResponse.data.is2faInconsistent) {
                    // Force to 2fa-required step to make user re-enable 2FA
                    setStep("2fa-required");
                } else {
                    setStep(fresh2faStatus === 1 ? "2fa-check" : "2fa-required");
                }
                
                updateAdminData(profileResponse.data);
                onRefreshUserData?.();
            } catch (error) {
                console.error("Failed to fetch profile:", error);
                if (!cancelled) {
                    apply2faStatus(normalize2faStatus(userGoogle2faStatus));
                }
            } finally {
                if (!cancelled) {
                    setIsCheckingStatus(false);
                }
            }
        };

        fetchFreshUserData();

        return () => {
            cancelled = true;
        };
    }, [isOpen, userGoogle2faStatus, onRefreshUserData, updateAdminData]);

    const formik = useFormik({
        initialValues: { otp: "" },
        enableReinitialize: true,
        onSubmit: async (values) => {
            if (values.otp.length !== 6) return;

            setIsLoading(true);
            try {
                const response = await google2faVerify({ otp: values.otp });

                if (response.status === 2) {
                    const errorMsg = response.error?.error || t("auth.invalid_g2a_otp") || "Invalid OTP";
                    
                    // Check if the error is about missing 2FA secret
                    if (errorMsg.includes("secret") || errorMsg.includes("2fa_secret_not_found")) {
                        toast.error("Your 2FA setup is incomplete. Please disable and re-enable 2FA from settings.");
                        setStep("2fa-required");
                    } else {
                        toast.error(errorMsg);
                    }
                } else {
                    setStep("password");
                }
            } catch (error: any) {
                toast.error(error.message || t("auth.invalid_g2a_otp") || "Invalid OTP");
            } finally {
                setIsLoading(false);
            }
        },
    });

    const handleClose = useCallback(() => {
        resetFormState();
        formik.resetForm();
        onClose();
    }, [onClose, formik]);

    useHeadlessDialogEscapeClose(isOpen, handleClose);

    const passwordSchema = z
        .string()
        .min(8, t("validation.password_min") || "Password must be at least 8 characters")
        .max(20, t("validation.password_max") || "Password cannot exceed 20 characters")
        .regex(
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/,
            t("validation.password_complexity") ||
            "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
        );

    const validateForm = () => {
        const newErrors: { newPassword?: string; confirmPassword?: string } = {};

        try {
            passwordSchema.parse(newPassword);
        } catch (error) {
            if (error instanceof z.ZodError) {
                newErrors.newPassword = error.errors[0].message;
            }
        }

        if (!confirmPassword) {
            newErrors.confirmPassword = t("validation.confirm_password_required") || "Confirm password is required";
        } else if (newPassword !== confirmPassword) {
            newErrors.confirmPassword =
                t("validation.confirm_password_mismatch") || "Passwords do not match";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsLoading(true);

        try {
            const payload: ChangePasswordGuardSitePayload = {
                userId,
                newPassword,
                confirmPassword,
            };

            const response = await changePasswordGuardSite(payload);

            if (response.status === 2) {
                const errorMessage = response.error?.error || t("common.failedToUpdate") || "Failed to update password";

                if (
                    (errorMessage.includes("Two-factor authentication") || errorMessage.includes("2FA")) &&
                    currentGoogle2faStatus !== 1
                ) {
                    toast.error(errorMessage);
                    setStep("2fa-required");
                } else {
                    toast.error(errorMessage);
                }
            } else {
                // Use a generic success message that works for all user types
                const successMessage = 
                    t("guard_module.password_reset_success") ||
                    t("auth.password_updated") ||
                    `Password for ${userName} has been reset successfully`;

                toast.success(response.message || successMessage);
                handleClose();
            }
        } catch (error: any) {
            toast.error(error.message || t("common.failedToUpdate") || "Failed to update password");
        } finally {
            setIsLoading(false);
        }
    };

    const handleEnable2FA = () => {
        handleClose();
        router.push(`/${lng}/${webUser}/google_authenticator`);
    };

    const modalTitle =
        step === "2fa-required"
            ? t(`${translationPrefix}.2fa_required`) || t("guard_module.2fa_required") || "Two-Factor Authentication Required"
            : step === "2fa-check"
                ? t(`${translationPrefix}.verify_2fa`) || t("guard_module.verify_2fa") || "Verify Two-Factor Authentication"
                : t(`${translationPrefix}.change_password`) || t("guard_module.change_password") || "Change Password";

    const renderFooter = (primary: React.ReactNode, showCancel = true) => (
        <div className="px-6 pb-6 mt-0">
            <div className="border-t border-border pt-4 flex w-full gap-3">
                {showCancel && (
                    <div className="flex-1">
                        <Button type="button" variant="outline" className="w-full h-11 rounded-xl font-semibold text-[15px]" onClick={handleClose} disabled={isLoading}>
                            {t("common.cancel") || "Cancel"}
                        </Button>
                    </div>
                )}
                <div className="flex-1">
                    {primary}
                </div>
            </div>
        </div>
    );

    return (
        <Dialog
            open={isOpen}
            onOpenChange={v => {
                if (!v) {
                    handleClose();
                }
            }}>
            <div className="flex min-h-full justify-center items-center px-4">
                <DialogContent 
                    className="border-none !outline-none focus:outline-none focus-visible:outline-none"
                    closeButton={false}
                >
                    <DialogHeader>
                        <DialogTitle>{modalTitle}</DialogTitle>
                    </DialogHeader>

                    <div className="dialog-body">
                        {step === "loading" || isCheckingStatus ? (
                            <div className="flex justify-center py-10">
                                <Loading2 />
                            </div>
                        ) : null}

                        {step === "2fa-required" && !isCheckingStatus && (
                            <div className="flex flex-col h-full">
                                <div className="space-y-4 px-6 py-4 flex-1">
                                    <p className="text-sm text-muted-foreground">
                                        {t(`${translationPrefix}.2fa_required_message`) ||
                                            t("guard_module.2fa_required_message") ||
                                            "Two-factor authentication must be enabled to reset employee passwords. This adds an extra layer of security."}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {t(`${translationPrefix}.2fa_required_description`) ||
                                            t("guard_module.2fa_required_description") ||
                                            "To protect your account and your employees, you must enable two-factor authentication before you can reset passwords."}
                                    </p>
                                </div>
                                {renderFooter(
                                    <Button type="button" className="w-full h-11 rounded-xl bg-[#0084ff] hover:bg-[#0070d9] text-white font-semibold text-[15px] shadow-sm" onClick={handleEnable2FA}>
                                        {t(`${translationPrefix}.enable_2fa`) || t("guard_module.enable_2fa") || "Enable 2FA"}
                                    </Button>
                                )}
                            </div>
                        )}

                        {step === "2fa-check" && !isCheckingStatus && (
                            <FormikProvider value={formik}>
                                <form onSubmit={formik.handleSubmit} className="flex flex-col h-full">
                                    <div className="space-y-4 px-6 py-4 flex-1">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">
                                                {t(`${translationPrefix}.enter_2fa_code`) ||
                                                    t("guard_module.enter_2fa_code") ||
                                                    "Enter the 6-digit code from your authenticator app"}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <div className="flex justify-center pt-2 pb-1">
                                                <CustomInputOtp
                                                    errorClassName="w-full flex items-center justify-center pt-4"
                                                    className=""
                                                    formik={formik}
                                                    handleSubmit={formik.handleSubmit}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                    {renderFooter(
                                        <Button
                                            type="submit"
                                            className="w-full h-11 rounded-xl bg-[#0084ff] hover:bg-[#0070d9] text-white font-semibold text-[15px] shadow-sm"
                                            disabled={isLoading || formik.values.otp.length !== 6}
                                        >
                                            {isLoading ? (
                                                <Loader className="w-4 h-4 animate-spin" />
                                            ) : (
                                                t("common.verify") || "Verify & Continue"
                                            )}
                                        </Button>
                                    )}
                                </form>
                            </FormikProvider>
                        )}

                        {step === "password" && !isCheckingStatus && (
                            <form onSubmit={handleSubmit} className="flex flex-col h-full">
                                <div className="space-y-4 px-6 py-4 flex-1">
                                    <p className="text-sm text-muted-foreground">
                                        {t(`${translationPrefix}.change_password_for`) ||
                                            t("guard_module.change_password_for") ||
                                            "Change password for"}
                                        :{" "}
                                        <span className="font-medium text-foreground">{userName}</span>
                                    </p>

                                    <div>
                                        <label htmlFor="newPassword" className="block text-sm font-medium mb-1">
                                            {t(`${translationPrefix}.new_password`) || t("guard_module.new_password") || "New Password"}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <div className="relative">
                                            <Input
                                                id="newPassword"
                                                type={showNewPassword ? "text" : "password"}
                                                value={newPassword}
                                                onChange={(e) => {
                                                    setNewPassword(e.target.value);
                                                    if (errors.newPassword) {
                                                        setErrors({ ...errors, newPassword: undefined });
                                                    }
                                                }}
                                                placeholder={
                                                    t(`${translationPrefix}.enter_new_password`) ||
                                                    t("guard_module.enter_new_password") ||
                                                    "Enter new password"
                                                }
                                                className={`input-class h-10 text-sm ${errors.newPassword ? "border-red-500" : ""}`}
                                                disabled={isLoading}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowNewPassword(!showNewPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                            >
                                                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                        {errors.newPassword && (
                                            <span className="pt-1 text-red-600 text-sm">{errors.newPassword}</span>
                                        )}
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {t("validation.password_requirements") ||
                                                "Password must be 8-20 characters with uppercase, lowercase, number, and special character"}
                                        </p>
                                    </div>

                                    <div>
                                        <label htmlFor="confirmPassword" className="block text-sm font-medium mb-1">
                                            {t(`${translationPrefix}.confirm_password`) ||
                                                t("guard_module.confirm_password") ||
                                                "Confirm Password"}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <div className="relative">
                                            <Input
                                                id="confirmPassword"
                                                type={showConfirmPassword ? "text" : "password"}
                                                value={confirmPassword}
                                                onChange={(e) => {
                                                    setConfirmPassword(e.target.value);
                                                    if (errors.confirmPassword) {
                                                        setErrors({ ...errors, confirmPassword: undefined });
                                                    }
                                                }}
                                                placeholder={
                                                    t(`${translationPrefix}.confirm_new_password`) ||
                                                    t("guard_module.confirm_new_password") ||
                                                    "Confirm new password"
                                                }
                                                className={`input-class h-10 text-sm ${errors.confirmPassword ? "border-red-500" : ""}`}
                                                disabled={isLoading}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                            >
                                                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                        {errors.confirmPassword && (
                                            <span className="pt-1 text-red-600 text-sm">{errors.confirmPassword}</span>
                                        )}
                                    </div>
                                </div>
                                {renderFooter(
                                    <Button type="submit" className="w-full h-11 rounded-xl bg-[#0084ff] hover:bg-[#0070d9] text-white font-semibold text-[15px] shadow-sm" disabled={isLoading}>
                                        {isLoading ? (
                                            <Loader className="w-4 h-4 animate-spin" />
                                        ) : (
                                            t(`${translationPrefix}.reset_password`) ||
                                            t("guard_module.reset_password") ||
                                            "Reset Password"
                                        )}
                                    </Button>
                                )}
                            </form>
                        )}
                    </div>
                </DialogContent>
            </div>
        </Dialog>
    );
};

export default ChangePasswordModal;
