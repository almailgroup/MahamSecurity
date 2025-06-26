"use client";
import React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { X } from "lucide-react";

interface Site {
  _id: string;
  name: string;
}
interface InstructionData {
  _id: string;
  site?: Site;
  title: string;
  description?: string;
  image?: string;
  isActive?: number;
}
interface Props {
  open: boolean;
  close: () => void;
  editData: InstructionData | null;
  t: (key: string) => string;
}

const InstructionViewModel: React.FC<Props> = ({ open, close, editData, t }) => {
  if (!editData) return null;

  return (
    <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={close}>
      <DialogBackdrop className="fixed inset-0 bg-black/60" />
      <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
        <div className="fixed inset-0 flex justify-center items-start mt-10">
          <DialogPanel
            transition
            className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
          >
            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
              <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight">
                {t("instruction.view_instruction")}
              </DialogTitle>
              <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                <X className="h-3 w-3" />
              </Button>
            </div>

            <div className="dialog-body px-6 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">{t("instruction.site")}</label>
                <div className="text-sm text-muted-foreground">
                  {editData.site?.name || "-"}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">{t("instruction.title")}</label>
                <div className="text-sm text-muted-foreground">
                  {editData.title || "-"}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">{t("instruction.description")}</label>
                <div
                  className="text-sm text-muted-foreground prose prose-sm max-w-none dark:prose-invert"
                  dangerouslySetInnerHTML={{ __html: editData.description || "-" }}
                />
              </div>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
};

export default InstructionViewModel;
