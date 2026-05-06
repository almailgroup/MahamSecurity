"use client";

import type React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SelfiePreviewModalProps {
  imageUrl: string;
  imageAlt: string;
  closeLabel: string;
  onClose: () => void;
}

const SelfiePreviewModal: React.FC<SelfiePreviewModalProps> = ({ imageUrl, imageAlt, closeLabel, onClose }) => {
  if (!imageUrl) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/70 flex items-center justify-center p-4">
      <div className="relative bg-white dark:bg-card rounded-lg p-2 max-w-2xl w-full">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title={closeLabel}
          aria-label={closeLabel}
          className="absolute top-2 right-2 z-10"
          onClick={onClose}
        >
          <X size={16} />
        </Button>
        <img src={imageUrl} alt={imageAlt} className="w-full max-h-[80vh] object-contain rounded-md" />
      </div>
    </div>
  );
};

export default SelfiePreviewModal;
