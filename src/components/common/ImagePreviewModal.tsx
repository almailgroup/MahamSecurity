"use client";
import Image from "next/image";
import { Dialog, DialogContent } from "@/components/ui/dialog";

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
  return (
    <Dialog open={modalOpen} onOpenChange={handleClose}>
      <DialogContent className="flex items-center justify-center border-input border shadow-none py-10">
        {imagePreview && (
          <div className="w-full">
            <Image
              src={imagePreview}
              alt="Selected"
              className="w-full h-full object-contain max-h-[400px]"
              height={300}
              width={353}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ImagePreviewModal;
