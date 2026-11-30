"use client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

export interface CommonModalTypeProps {
  modalOpen: boolean;
  modelClose: () => void;
  imagePreview?: any;
  imageDescription?: any;
}

const ImagePreviewModal: React.FC<CommonModalTypeProps> = ({ modalOpen, modelClose, imagePreview }) => {
  const handleClose = () => {
    modelClose();
  };
  if (!modalOpen || !imagePreview) return null;

  return (
    <Dialog open={modalOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
      <DialogContent
        closeButton={false}
        className="max-w-3xl overflow-hidden"
      >
        <Button
          type="button"
          variant="ghost"
          aria-label="Close"
          className="absolute top-3 end-3 z-[60] size-8 rounded-full border-0 p-0 shadow-md outline-none ring-0 ring-offset-0 bg-black/70 text-white hover:bg-black hover:text-white focus-visible:ring-0 focus-visible:ring-offset-0"
          onClick={handleClose}
        >
          <X className="h-4 w-4" />
        </Button>
        <div className="w-full p-4 pt-12 flex items-center justify-center">
          {/* Always render original at full fidelity in the preview dialog */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagePreview}
            alt="Image preview"
            className="max-h-[80vh] w-auto max-w-full object-contain mx-auto"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ImagePreviewModal;
