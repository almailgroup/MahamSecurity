
"use client";
import { useState, useRef } from "react";
import Image from "next/image";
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
const BASE_PATH = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export interface CommonModalTypeProps {
  modalOpen: boolean;
  modelClose: () => void;
  mediaItems?: Array<{
    path: string;
    thumbnail?: string;
    messageType: number; // 2=image, 4=video
    name?: string;
  }>;
  initialIndex?: number;
}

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

  return (
    <Dialog open={modalOpen} onOpenChange={handleClose} >
      <DialogContent closeButton={false} className="flex flex-col items-center justify-center max-h-[80vh] transition-all duration-300 ease-in-out p-0 bg-transparent border-0 shadow-none max-w-full">
        <div className="size-full">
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

            {mediaItems?.map((media, index) => (
              <SwiperSlide key={index} className="flex items-center justify-center">
                <div className="flex justify-center items-center h-full w-full px-6">
                  {
                    <div
                      className={cn(
                        "msg-item rounded-lg overflow-hidden flex justify-center items-center bg-white/20 shadow-common relative min-w-[200px] min-h-[200px]",
                        media?.messageType == 2
                          ? "msg-image"
                          : media.messageType == 4
                            ? "msg-video"
                            : media.messageType == 3 ||
                              media.messageType == 8
                              ? "msg-file max-w-[200px] size-[200px] p-6"
                              : ""
                      )}
                    >
                      <div className="action-button z-[2] absolute top-3 end-3 flex gap-2">
                        <Button
                          variant={"danger"}
                          className="size-8 bg-red-500 text-white hover:bg-red-700 p-1.5 rounded-full"
                          onClick={() => handleClose()}
                        >
                          <X />
                        </Button>
                      </div>
                      {media.messageType === 2 && (
                        <img
                          src={`${BASE_PATH}/${media?.path}`}
                          alt={`Image ${index + 1}`}
                          className="object-contain max-w-full rounded max-h-[90vh]"
                        />
                      )}

                      {media.messageType === 4 && (
                        <video
                          controls
                          autoPlay
                          className="max-w-full rounded max-h-[90vh]"
                        >
                          <source src={`${BASE_PATH}/${media?.path}`} />
                          Your browser does not support the video tag.
                        </video>
                      )}
                    </div>
                  }

                </div>
              </SwiperSlide>
            ))}
          </Swiper>
          {/* <div className="text-center text-sm text-gray-600">
            {mediaItems[activeIndex]?.name || `Item ${activeIndex + 1} of ${mediaItems.length}`}
          </div> */}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MediaPreviewModal;

