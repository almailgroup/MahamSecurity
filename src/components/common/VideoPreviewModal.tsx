"use client";
import Image from "next/image";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export interface CommonModalTypeProps {
  modalOpen: boolean;
  modelClose: () => void;
  videoPreview?: any;
}

const VideoPreviewModal: React.FC<CommonModalTypeProps> = ({
  modalOpen,
  modelClose,
  videoPreview,
}) => {
  const handleClose = () => {
    modelClose();
  };
  return (
    <Dialog open={modalOpen} onOpenChange={handleClose}>
      <DialogContent className="flex items-center justify-center border-input border shadow-none py-10">
        {
          videoPreview &&
          <div className="w-full">
            <video controls className="w-full h-full object-contain max-h-[400px]">
              <source src={videoPreview} />
            </video>
          </div>
        }
      </DialogContent>
    </Dialog>
  );
};

export default VideoPreviewModal;
