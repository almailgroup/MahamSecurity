
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';
import { Drawer, DrawerClose, DrawerContent } from './drawer';
type AudioPlayerProps = {
    playerOpen?: boolean;
    isAudioPlayerLink?: string | any;
    setIsPlayerOpen?: (open: boolean) => void;
    setIsAudioPlayerLink?: any;
    className?: string;
}

const MP3AudioPlayer = ({ playerOpen, isAudioPlayerLink, className, setIsPlayerOpen, setIsAudioPlayerLink }: AudioPlayerProps) => {

    const handleCloseDrawe = (isOpen: boolean) => {
        if (!isOpen) {
            setIsPlayerOpen?.(false);
            setIsAudioPlayerLink?.(null);
        }
    };
    return (
        <Drawer open={playerOpen} onOpenChange={handleCloseDrawe}>
            <DrawerContent topDividerClass="hidden">
                <div className="mx-auto w-full">
                    <div className={cn("mp3-audio-player flex items-center gap-6 w-full px-4 py-2.5", className)}>
                        <AudioPlayer
                            className="!shadow-none !p-0"
                            autoPlay
                            src={isAudioPlayerLink}
                        />
                        <DrawerClose>
                            <button onClick={() => handleCloseDrawe} className='size-8 flex-shrink-0 rounded-full bg-red-500 text-white flex justify-center items-center'><X className="size-5" /></button>
                        </DrawerClose>
                    </div>
                </div>
            </DrawerContent>
        </Drawer>
    )
}

export default MP3AudioPlayer