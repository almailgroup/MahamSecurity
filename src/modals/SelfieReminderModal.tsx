import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface SelfieReminderModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (applyTo: 0 | 1) => void;
    applyTo: 0 | 1;
    setApplyTo: (val: 0 | 1) => void;
    t: (key: string) => string;
}

export function SelfieReminderModal({
    isOpen,
    onClose,
    onConfirm,
    applyTo,
    setApplyTo,
    t
}: SelfieReminderModalProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t("common_setting.apply_notification_interval")}</DialogTitle>
                </DialogHeader>
                <div className="p-6 space-y-4">
                    <div className="flex items-start space-x-3">
                        <input
                            type="radio"
                            id="applyAll"
                            name="applyTo"
                            value={1}
                            checked={applyTo === 1}
                            onChange={() => setApplyTo(1)}
                            className="mt-1"
                        />
                        <div>
                            <label htmlFor="applyAll" className="text-sm font-medium block">
                                {t("common_setting.all_employees")}
                            </label>
                            <p className="text-xs text-gray-500 mt-1">
                                {t("common_setting.all_employees_desc")}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start space-x-3">
                        <input
                            type="radio"
                            id="applyNew"
                            name="applyTo"
                            value={0}
                            checked={applyTo === 0}
                            onChange={() => setApplyTo(0)}
                            className="mt-1"
                        />
                        <div>
                            <label htmlFor="applyNew" className="text-sm font-medium block">
                                {t("common_setting.new_employees")}
                            </label>
                            <p className="text-xs text-gray-500 mt-1">
                                {t("common_setting.new_employees_desc")}
                            </p>
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        {t("common.cancel") || "Cancel"}
                    </Button>
                    <Button onClick={() => onConfirm(applyTo)}>
                        {t("auth.save") || "Confirm"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
