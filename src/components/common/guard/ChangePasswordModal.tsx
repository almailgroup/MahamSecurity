"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Lock } from "lucide-react";
import { forgetPasswordGuard } from "@/actions/authAction";
import Swal from "sweetalert2";
import { z } from "zod";

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
    guardId: string;
    guardName: string;
    t: (key: string) => string;
}

const ChangePasswordModal = ({ isOpen, onClose, guardId, guardName, t }: ChangePasswordModalProps) => {
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});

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
            const response = await forgetPasswordGuard({
                guardId,
                newPassword,
                confirmPassword,
            });

            if (response.status === 2) {
                // Error response
                const errorMessage = response.error?.error || t("common.failedToUpdate") || "Failed to update password";
                Swal.fire({
                    icon: "error",
                    title: t("common.error") || "Error",
                    text: errorMessage,
                });
            } else {
                // Success response
                Swal.fire({
                    icon: "success",
                    title: t("common.success") || "Success",
                    text:
                        response.message ||
                        t("guard_module.password_reset_success") ||
                        `Password for ${guardName} has been reset successfully`,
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
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Lock className="h-5 w-5" />
                        {t("guard_module.change_password") || "Change Password"}
                    </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                    <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">
                            {t("guard_module.change_password_for") || "Change password for"}: <strong>{guardName}</strong>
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
            </DialogContent>
        </Dialog>
    );
};

export default ChangePasswordModal;
