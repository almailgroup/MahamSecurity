import { cn } from "@/lib/utils"

type errorMessageProps = {
    className?: string,
    errorData?: any,
}

export default function ErrorMessage({ className, errorData }: errorMessageProps) {
    return (
        errorData && <p className={cn("error-label text-red-700 mt-1.5 !leading-none", className)}>{errorData}</p>
    )
}