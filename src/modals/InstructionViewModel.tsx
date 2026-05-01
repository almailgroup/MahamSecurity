"use client";
import React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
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

const InstructionViewModal: React.FC<Props> = ({ open, close, editData, t }) => {
   useHeadlessDialogEscapeClose(open && !!editData, close);

   if (!editData) return null;

   return (
      <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={() => {}}>
         <DialogBackdrop className="fixed inset-0 bg-black/60" />
         <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
            <div className="fixed inset-0 flex justify-center items-start mt-10">
               <DialogPanel
                  transition
                  className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
               >
                  {/* Header - matches the form modal exactly */}
                  <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                     <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight rtl:text-right">
                        {t("instruction.view_instruction")}
                     </DialogTitle>
                     <Button
                        onClick={close}
                        variant={"outline"}
                        className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                     >
                        <X className="h-3 w-3" />
                     </Button>
                  </div>

                  {/* Body - matches the form modal structure exactly */}
                  <div className="dialog-body">
                     <div className="space-y-4 px-6 py-4">
                        {/* Site Field */}
                        <div>
                           <label htmlFor="site" className="block text-sm font-medium mb-1">
                              {t("instruction.site")}
                           </label>
                           <div className="input-class h-10 text-md px-3 py-2 rounded-md border border-input bg-background flex items-center">
                              <span className="text-sm">
                                 {editData.site?.name || t("general_module.no_site_assigned")}
                              </span>
                           </div>
                        </div>

                        {/* Title Field */}
                        <div>
                           <label htmlFor="title" className="block text-sm font-medium mb-1">
                              {t("instruction.title")}
                           </label>
                           <div className="input-class h-10 text-md px-3 py-2 rounded-md border border-input bg-background flex items-center">
                              <span className="text-sm">{editData.title || "-"}</span>
                           </div>
                        </div>

                        {/* Description Field - matches ReactQuill container exactly */}
                        <div>
                           <label htmlFor="description" className="block text-sm font-medium mb-1">
                              {t("instruction.description")}
                           </label>
                           <div className="relative">
                              {/* Mimic ReactQuill toolbar */}
                              <div className="border border-input rounded-t-md bg-background px-2 py-1 border-b-0">
                                 {/* <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <span className="px-2 py-1 text-xs">Content Preview</span>
                      </div> */}
                              </div>

                              {/* Content area that matches ReactQuill editor */}
                              <div className="min-h-[200px] border border-input rounded-b-md bg-background border-t-0">
                                 <div className="p-3 min-h-[200px] overflow-auto">
                                    {editData.description ? (
                                       <div
                                          className="prose prose-sm max-w-none dark:prose-invert leading-relaxed
                                     [&_*]:text-foreground [&_h1]:text-foreground [&_h2]:text-foreground 
                                     [&_h3]:text-foreground [&_h4]:text-foreground [&_h5]:text-foreground 
                                     [&_h6]:text-foreground [&_p]:text-foreground [&_span]:text-foreground
                                     [&_strong]:text-foreground [&_b]:text-foreground [&_em]:text-foreground 
                                     [&_i]:text-foreground [&_ul]:text-foreground [&_ol]:text-foreground
                                     [&_li]:text-foreground [&_blockquote]:text-foreground [&_a]:text-primary
                                     prose-p:my-2 prose-headings:my-2"
                                          dangerouslySetInnerHTML={{ __html: editData.description }}
                                       />
                                    ) : (
                                       <span className="text-sm text-muted-foreground italic">
                                          {t("instruction.no_description_available")}
                                       </span>
                                    )}
                                 </div>
                              </div>
                           </div>
                        </div>

                        {/* Status Field (if needed) */}
                        {typeof editData.isActive !== "undefined" && (
                           <div>
                              <label className="block text-sm font-medium mb-1">{t("common.status")}</label>
                              <div className="input-class h-10 text-md px-3 py-2 rounded-md border border-input bg-background flex items-center">
                                 <span
                                    className={`text-sm font-medium ${editData.isActive === 1
                                          ? "text-green-600 dark:text-green-400"
                                          : "text-red-600 dark:text-red-400"
                                       }`}
                                 >
                                    {editData.isActive === 1 ? t("common.active") : t("common.inactive")}
                                 </span>
                              </div>
                           </div>
                        )}
                     </div>
                  </div>
               </DialogPanel>
            </div>
         </div>
      </Dialog>
   );
};

export default InstructionViewModal;
