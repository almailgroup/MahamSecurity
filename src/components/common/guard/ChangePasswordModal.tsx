"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff, Loader, X } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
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
    guardId?: string;
    guardName?: string;
    siteId?: string;
    siteName?: string;
    supervisorId?: string;
    supervisorName?: string;
    userType: "guard" | "site" | "supervisor";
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
    guardId,
    guardName,
    siteId,
    siteName,
    supervisorId,
    supervisorName,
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

    const userName =
        userType === "guard" ? guardName : userType === "site" ? siteName : supervisorName;

    const i18nPrefix =
        userType === "supervisor" ? "supervisor" : userType === "site" ? "site" : "guard_module";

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
                setStep(fresh2faStatus === 1 ? "2fa-check" : "2fa-required");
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
                    toast.error(response.error?.error || t("auth.invalid_g2a_otp") || "Invalid OTP");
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
                newPassword,
                confirmPassword,
                ...(userType === "guard"
                    ? { guardId: guardId! }
                    : userType === "site"
                      ? { siteId: siteId! }
                      : { supervisorId: supervisorId! }),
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
                const successMessage =
                    userType === "guard"
                        ? t("guard_module.password_reset_success") ||
                          `Password for ${userName} has been reset successfully`
                        : userType === "site"
                          ? t("site.password_reset_success") ||
                            `Password for ${userName} has been reset successfully`
                          : t("supervisor.password_reset_success") ||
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
            ? t(`${i18nPrefix}.2fa_required`) || t("guard_module.2fa_required") || "Two-Factor Authentication Required"
            : step === "2fa-check"
              ? t(`${i18nPrefix}.verify_2fa`) || t("guard_module.verify_2fa") || "Verify Two-Factor Authentication"
              : t(`${i18nPrefix}.change_password`) || t("guard_module.change_password") || "Change Password";

    const renderFooter = (primary: React.ReactNode, showCancel = true) => (
        <div className="border-t border-border pt-4 space-y-2">
            {primary}
            {showCancel && (
                <Button type="button" variant="outline" className="w-full" onClick={handleClose} disabled={isLoading}>
                    {t("common.cancel") || "Cancel"}
                </Button>
            )}
        </div>
    );

    return (
        <Dialog open={isOpen} as="div" className="relative z-20 focus:outline-none" onClose={() => {}}>
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen h-screen overflow-y-auto">
                <div className="flex min-h-full justify-center items-center px-4">
                    <DialogPanel
                        transition
                        className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative rtl:text-right">
                            <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight">
                                {modalTitle}
                            </DialogTitle>
                            <Button
                                type="button"
                                onClick={handleClose}
                                variant="outline"
                                className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                            >
                                <X className="h-3 w-3" />
                            </Button>
                        </div>

                        <div className="dialog-body">
                            {step === "loading" || isCheckingStatus ? (
                                <div className="flex justify-center py-10">
                                    <Loading2 />
                                </div>
                            ) : null}

                            {step === "2fa-required" && !isCheckingStatus && (
                                <div className="space-y-4 px-6 py-4">
                                    <p className="text-sm text-muted-foreground">
                                        {t(`${i18nPrefix}.2fa_required_message`) ||
                                            t("guard_module.2fa_required_message") ||
                                            "Two-factor authentication must be enabled to reset employee passwords. This adds an extra layer of security."}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {t(`${i18nPrefix}.2fa_required_description`) ||
                                            t("guard_module.2fa_required_description") ||
                                            "To protect your account and your employees, you must enable two-factor authentication before you can reset passwords."}
                                    </p>
                                    {renderFooter(
                                        <Button type="button" className="w-full" onClick={handleEnable2FA}>
                                            {t(`${i18nPrefix}.enable_2fa`) || t("guard_module.enable_2fa") || "Enable 2FA"}
                                        </Button>
                                    )}
                                </div>
                            )}

                            {step === "2fa-check" && !isCheckingStatus && (
                                <FormikProvider value={formik}>
                                    <form onSubmit={formik.handleSubmit} className="space-y-4 px-6 py-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">
                                                {t(`${i18nPrefix}.enter_2fa_code`) ||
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
                                        {renderFooter(
                                            <Button
                                                type="submit"
                                                className="w-full"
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
                                <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                    <p className="text-sm text-muted-foreground">
                                        {t(`${i18nPrefix}.change_password_for`) ||
                                            t("guard_module.change_password_for") ||
                                            "Change password for"}
                                        :{" "}
                                        <span className="font-medium text-foreground">{userName}</span>
                                    </p>

                                    <div>
                                        <label htmlFor="newPassword" className="block text-sm font-medium mb-1">
                                            {t(`${i18nPrefix}.new_password`) || t("guard_module.new_password") || "New Password"}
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
                                                    t(`${i18nPrefix}.enter_new_password`) ||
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
                                            {t(`${i18nPrefix}.confirm_password`) ||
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
                                                    t(`${i18nPrefix}.confirm_new_password`) ||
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

                                    {renderFooter(
                                        <Button type="submit" className="w-full" disabled={isLoading}>
                                            {isLoading ? (
                                                <Loader className="w-4 h-4 animate-spin" />
                                            ) : (
                                                t(`${i18nPrefix}.reset_password`) ||
                                                t("guard_module.reset_password") ||
                                                "Reset Password"
                                            )}
                                        </Button>
                                    )}
                                </form>
                            )}
                        </div>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
};

export default ChangePasswordModal;
