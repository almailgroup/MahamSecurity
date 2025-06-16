type loaderProps = {}

const Loading = ({ }: loaderProps) => {
    return (
        <div className="flex items-center justify-center h-screen max-h-[calc(100vh-390px)]">
            <div className="relative">
                <div className="h-24 w-24 rounded-full border-t-8 border-b-8 border-gray-200 dark:border-card" />
                <div className="absolute top-0 left-0 h-24 w-24 rounded-full border-t-8 border-b-8 border-primary animate-spin">
                </div>
            </div>
        </div>
    )
}

export default Loading