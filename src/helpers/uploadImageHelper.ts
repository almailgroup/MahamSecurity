import axios from "axios"

const NEXT_UPLOAD_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL

export const uploadFile = async (file: File, type: string) => {
    try {
        const formData = new FormData();
        // Note: The API expects 'upload' as the key, not 'image'
        formData.append('upload', file);
        formData.append('type', type); // Add type to form data as shown in the params

        const res = await axios.post(
            `${NEXT_UPLOAD_API_BASE_URL}/upload-file`,
            formData,
            {
                headers: {
                    "Content-Type": "multipart/form-data",
                    'env': 'test',

                },
            }
        );
        // Return the file path from the response
        return res.data.data[0].path;
    } catch (error: any) {
        let message = error.response?.data?.message ?? error.message;
        throw new Error(message);
    }
};

interface FileDetail {
    path: string;
    // ... other properties if needed
}
interface UploadResponse {
    data: {
        fileDetails: FileDetail[];
    };
}
export const uploadMultipleFiles = async (files: File[], type: string): Promise<string[]> => {
    try {
        let formData = new FormData()
        files?.forEach((file: File) => {
            formData.append('files', file)
        })

        const url = `${NEXT_UPLOAD_API_BASE_URL}/upload-multi-file${type ? `?type=${type}` : ''}`;
        const res = await axios.post<UploadResponse>(url, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
                'env': 'test'
            }
        })
        
        return res.data.data.fileDetails.map(file => file.path);
    } catch (error: any) {
        let message = error.response?.data?.message ?? error.message
        throw new Error(message)
    }
}