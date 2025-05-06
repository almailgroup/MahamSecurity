import { axiosPrivate } from "@/security/axios"

const NEXT_UPLOAD_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL

export const uploadFile = async (file: any, type: string) => {
    try {
        const formData = new FormData()
        formData.append('image', file)
        const res = await axiosPrivate.post(`${NEXT_UPLOAD_API_BASE_URL}/upload-file${type ? `?type=${type}` : ""}`, formData, {
            headers: {
                "Content-type": "multipart/form-data",
            },
        });
        return res?.data?.data?.file?.path
    } catch (error: any) {
        let message = error.response.data.message ?? error.message
        throw new Error(message)
    }
}

// export const uploadMultipleFiles = async (files: File[], type: string) => {
//     try {
//         let formData: any = new FormData()
//         files?.forEach((file: File) => {
//             formData.append('files', file)
//         })

//         const url = `${NEXT_UPLOAD_API_BASE_URL}/upload-multi-file${type ? `?type=${type}` : ''}`;
//         const res = await axiosPrivate.post(url, formData, {
//             headers: {
//                 'Content-Type': 'multipart/form-data'
//             }
//         })
        
//         return res?.data?.data?.imageNames
//     } catch (error: any) {
//         let message = error.response?.data?.message ?? error.message
//         throw new Error(message)
//     }
// }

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
        const res = await axiosPrivate.post<UploadResponse>(url, formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            }
        })
        
        return res.data.data.fileDetails.map(file => file.path);
    } catch (error: any) {
        let message = error.response?.data?.message ?? error.message
        throw new Error(message)
    }
}