import { cn } from "@/lib/utils";
import { useState } from "react";
import ReactQuill from "react-quill"
import 'react-quill/dist/quill.snow.css';

type reactQuillTextEditorProps = {
    className?: string
}

const ReactQuillTextEditor = ({ className, ...props }: reactQuillTextEditorProps) => {
    const [value, setValue] = useState<string>('');
    return (
        <ReactQuill theme="snow" className={cn(className)} value={value} {...props} onChange={setValue} />
    )
}

export default ReactQuillTextEditor