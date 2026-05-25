"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Lock, Shield, AlertTriangle } from "lucide-react";
import { changePasswordGuardSite, getProfile, google2faVerify } from "@/actions/authAction";
import Swal from "sweetalert2";
import { z } from "zod";
import CustomInputOtp from "@/components/ui/custom-input-otp";
import { useFormik, FormikProvider } from "formik";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import Loading2 from "../loader2";

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
    guardId?: string;
    guardName?: string;
    siteId?: string;
    siteName?: string;
    userType: "guard" | "site"; // Specify whether it's for guard or site
    t: (key: string) => string;
    userGoogle2faStatus: number; // 1 = enabled, 2 = disabled
    onRefreshUserData?: () => void; // Callback to refresh user data
}

const normalize2faStatus = (status: unknown): number => {
    const value = Number(status);
    return value === 1 ? 1 : 2;
};

const ChangePasswordModal = ({ isOpen, onClose, guardId, guardName, siteId, siteName, userType, t, userGoogle2faStatus, onRefreshUserData }: ChangePasswordModalProps) => {
    const router = useRouter();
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

    // Get the ID and name based on userType
    const userId = userType === "guard" ? guardId : siteId;
    const userName = userType === "guard" ? guardName : siteName;

    const apply2faStatus = (status: number) => {
        setCurrentGoogle2faStatus(status);
        setStep(status === 1 ? "2fa-check" : "2fa-required");
    };

    // Fetch fresh user profile when modal opens (API success has no status: 1 field)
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

    // Formik for OTP
    const formik = useFormik({
        initialValues: {
            otp: "",
        },
        onSubmit: async (values) => {
            if (values.otp.length !== 6) {
                return;
            }

            setIsLoading(true);
            try {
                // Verify OTP using the google2faVerify API
                const response = await google2faVerify({
                    otp: values.otp,
                });

                if (response.status === 2) {
                    // OTP verification failed
                    Swal.fire({
                        icon: "error",
                        title: t("common.error") || "Error",
                        text: response.error?.error || t("auth.invalid_g2a_otp") || "Invalid OTP",
                    });
                } else {
                    // OTP verified successfully, move to password step
                    setStep("password");
                }
            } catch (error: any) {
                Swal.fire({
                    icon: "error",
                    title: t("common.error") || "Error",
                    text: error.message || t("auth.invalid_g2a_otp") || "Invalid OTP",
                });
            } finally {
                setIsLoading(false);
            }
        },
    });

    // Password validation schema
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

        // Validate new password
        try {
            passwordSchema.parse(newPassword);
        } catch (error) {
            if (error instanceof z.ZodError) {
                newErrors.newPassword = error.errors[0].message;
            }
        }

        // Validate confirm password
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

        if (!validateForm()) {
            return;
        }

        setIsLoading(true);

        try {
            const payload: any = {
                newPassword,
                confirmPassword,
            };

            // Add the appropriate ID based on userType
            if (userType === "guard") {
                payload.guardId = guardId;
            } else {
                payload.siteId = siteId;
            }

            // Call the combined API
            const response = await changePasswordGuardSite(payload);

            if (response.status === 2) {
                // Error response
                const errorMessage = response.error?.error || t("common.failedToUpdate") || "Failed to update password";
                
                // Only show "enable 2FA" step when 2FA is actually disabled on the account
                if (
                    (errorMessage.includes("Two-factor authentication") || errorMessage.includes("2FA")) &&
                    currentGoogle2faStatus !== 1
                ) {
                    Swal.fire({
                        icon: "error",
                        title: t("common.error") || "Error",
                        text: errorMessage,
                    });
                    setStep("2fa-required");
                } else {
                    Swal.fire({
                        icon: "error",
                        title: t("common.error") || "Error",
                        text: errorMessage,
                    });
                }
            } else {
                // Success response
                const successMessage = userType === "guard"
                    ? t("guard_module.password_reset_success") || `Password for ${userName} has been reset successfully`
                    : t("site.password_reset_success") || `Password for ${userName} has been reset successfully`;
                    
                Swal.fire({
                    icon: "success",
                    title: t("common.success") || "Success",
                    text: response.message || successMessage,
                    timer: 2000,
                    showConfirmButton: false,
                });
                handleClose();
            }
        } catch (error: any) {
            Swal.fire({
                icon: "error",
                title: t("common.error") || "Error",
                text: error.message || t("common.failedToUpdate") || "Failed to update password",
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleClose = () => {
        setNewPassword("");
        setConfirmPassword("");
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setErrors({});
        formik.resetForm();
        setStep("loading");
        onClose();
    };

    const handleEnable2FA = () => {
        handleClose();
        router.push("/en/company/google_authenticator");
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {step === "2fa-required" ? (
                            <>
                                <Shield className="h-5 w-5 text-yellow-500" />
                                {t("guard_module.2fa_required") || "Two-Factor Authentication Required"}
                            </>
                        ) : step === "2fa-check" ? (
                            <>
                                <Shield className="h-5 w-5 text-blue-500" />
                                {t("guard_module.verify_2fa") || "Verify Two-Factor Authentication"}
                            </>
                        ) : (
                            <>
                                <Lock className="h-5 w-5" />
                                {t("guard_module.change_password") || "Change Password"}
                            </>
                        )}
                    </DialogTitle>
                </DialogHeader>

                {step === "loading" || isCheckingStatus ? (
                    <div className="flex justify-center py-10">
                        <Loading2 />
                    </div>
                ) : null}

                {/* Step 1: 2FA Required (if disabled) */}
                {step === "2fa-required" && !isCheckingStatus && (
                    <div className="space-y-4 mt-4">
                        <div className="flex items-start gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                            <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-red-800 dark:text-red-200">
                                {t("guard_module.2fa_required_message") ||
                                    "Two-factor authentication must be enabled to reset employee passwords. This adds an extra layer of security."}
                            </p>
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">
                                {t("guard_module.2fa_required_description") ||
                                    "To protect your account and your employees, you must enable two-factor authentication before you can reset passwords."}
                            </p>
                        </div>

                        <div className="flex justify-end gap-3 pt-4">
                            <Button type="button" variant="outline" onClick={handleClose}>
                                {t("common.cancel") || "Cancel"}
                            </Button>
                            <Button type="button" onClick={handleEnable2FA}>
                                {t("guard_module.enable_2fa") || "Enable 2FA"}
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 2: OTP Verification (if 2FA enabled) */}
                {step === "2fa-check" && !isCheckingStatus && (
                    <FormikProvider value={formik}>
                        <form onSubmit={formik.handleSubmit} className="space-y-4 mt-4">
                            <div className="space-y-2">
                                <p className="text-sm text-muted-foreground text-center">
                                    {t("guard_module.enter_2fa_code") ||
                                        "Enter the 6-digit code from your authenticator app to continue"}
                                </p>
                            </div>

                            <div className="flex justify-center">
                                <CustomInputOtp
                                    errorClassName="w-full flex items-center justify-center pt-4"
                                    className=""
                                    formik={formik}
                                    handleSubmit={formik.handleSubmit}
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4">
                                <Button type="button" variant="outline" onClick={handleClose} disabled={isLoading}>
                                    {t("common.cancel") || "Cancel"}
                                </Button>
                                <Button 
                                    type="submit" 
                                    disabled={isLoading || formik.values.otp.length !== 6}
                                >
                                    {t("common.verify") || "Verify & Continue"}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                )}

                {/* Step 3: Password Change Form */}
                {step === "password" && !isCheckingStatus && (
                    <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                        <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">
                                {t("guard_module.change_password_for") || "Change password for"}: <strong>{userName}</strong>
                            </p>
                        </div>

                        {/* New Password Field */}
                        <div className="space-y-2">
                            <Label htmlFor="newPassword">
                                {t("guard_module.new_password") || "New Password"} <span className="text-red-500">*</span>
                            </Label>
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
                                    placeholder={t("guard_module.enter_new_password") || "Enter new password"}
                                    className={errors.newPassword ? "border-red-500" : ""}
                                    disabled={isLoading}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                                >
                                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                            {errors.newPassword && <p className="text-sm text-red-500">{errors.newPassword}</p>}
                            <p className="text-xs text-muted-foreground">
                                {t("validation.password_requirements") ||
                                    "Password must be 8-20 characters with uppercase, lowercase, number, and special character"}
                            </p>
                        </div>

                        {/* Confirm Password Field */}
                        <div className="space-y-2">
                            <Label htmlFor="confirmPassword">
                                {t("guard_module.confirm_password") || "Confirm Password"}{" "}
                                <span className="text-red-500">*</span>
                            </Label>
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
                                    placeholder={t("guard_module.confirm_new_password") || "Confirm new password"}
                                    className={errors.confirmPassword ? "border-red-500" : ""}
                                    disabled={isLoading}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                                >
                                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                            {errors.confirmPassword && <p className="text-sm text-red-500">{errors.confirmPassword}</p>}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex justify-end gap-3 pt-4">
                            <Button type="button" variant="outline" onClick={handleClose} disabled={isLoading}>
                                {t("common.cancel") || "Cancel"}
                            </Button>
                            <Button type="submit" disabled={isLoading}>
                                {isLoading
                                    ? t("common.updating") || "Updating..."
                                    : t("guard_module.reset_password") || "Reset Password"}
                            </Button>
                        </div>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
};

export default ChangePasswordModal;
