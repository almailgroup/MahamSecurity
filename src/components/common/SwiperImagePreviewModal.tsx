"use client";
import { useState, useRef } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import type SwiperCore from "swiper";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { X } from "lucide-react";
import IconPdf from "../icons/IconPdf";

const BASE_PATH = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export interface CommonModalTypeProps {
  modalOpen: boolean;
  modelClose: () => void;
  mediaItems?: string[];
  initialIndex?: number;
}

// Helpers to detect file type
const isImage = (filePath: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(filePath);
const isVideo = (filePath: string) => /\.(mp4|webm|ogg)$/i.test(filePath);
const isPdf = (filePath: string) => /\.(pdf)$/i.test(filePath);

const getFileTypeClass = (filePath: string) => {
  if (isImage(filePath)) return "msg-image";
  if (isVideo(filePath)) return "msg-video";
  if (isPdf(filePath)) return "msg-pdf";
  return "msg-file max-w-[200px] size-[200px] p-6";
};

const MediaPreviewModal: React.FC<CommonModalTypeProps> = ({
  modalOpen,
  modelClose,
  mediaItems = [],
  initialIndex = 0,
}) => {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const swiperRef = useRef<SwiperCore>();

  const handleClose = () => {
    modelClose();
  };

  const updateIndex = (swiper: any) => {
    setActiveIndex(swiper.realIndex);
  };

  const handleIconClick = (pdf: any) => {
    window.open(pdf, "_blank");
  };

  return (
    <Dialog open={modalOpen} onOpenChange={handleClose}>
      <DialogContent closeButton={false} className="p-0 overflow-hidden">
        {/* Close button at modal top-right corner, outside image */}
        <Button
          variant="ghost"
          className="absolute top-3 end-3 z-[50] size-8 rounded-full border-0 p-0 shadow-none outline-none ring-0 ring-offset-0 bg-secondary/20 text-secondary hover:bg-secondary hover:text-white focus-visible:ring-0 focus-visible:ring-offset-0 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
          onClick={handleClose}
        >
          <X className="h-4 w-4" />
        </Button>
        <div className="size-full pt-10 pb-4">
          <Swiper
            modules={[Navigation, Pagination]}
            navigation
            pagination={{ clickable: true }}
            spaceBetween={20}
            slidesPerView={1}
            initialSlide={initialIndex}
            onSwiper={(swiper) => (swiperRef.current = swiper)}
            onSlideChange={updateIndex}
            className="imagePreview-modal"
          >
            {mediaItems.map((media, index) => (
              <SwiperSlide key={index} className="flex items-center justify-center">
                <div className="flex justify-center items-center h-full w-full px-6">
                  <div
                    className={cn(
                      "msg-item rounded-lg overflow-hidden flex justify-center items-center bg-white/20 shadow-common relative min-w-[200px] min-h-[200px]",
                      getFileTypeClass(media)
                    )}
                  >
                    {isImage(media) && (
                      <img
                        src={`${BASE_PATH}/${media}`}
                        alt={`Image ${index + 1}`}
                        className="object-contain max-w-full rounded max-h-[90vh]"
                      />
                    )}

                    {isPdf(media) && (
                      <div
                        className="object-contain max-w-full rounded max-h-[90vh]"
                        onClick={() => handleIconClick(`${BASE_PATH}/${media}`)}
                      >
                        <IconPdf className="w-[90%]" />
                      </div>
                    )}

                    {isVideo(media) && (
                      <video controls className="max-w-full rounded max-h-[90vh]">
                        <source src={`${BASE_PATH}/${media}`} />
                        Your browser does not support the video tag.
                      </video>
                    )}
                  </div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MediaPreviewModal;
