import axios from "axios";
import { getUploadSignedURL } from "@/aws/fileUpload";

const NEXT_UPLOAD_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export const uploadFile = async (file: File, type: string) => {
   try {
      const formData = new FormData();
      // Note: The API expects 'upload' as the key, not 'image'
      formData.append("upload", file);
      formData.append("type", type); // Add type to form data as shown in the params

      const res = await axios.post(`${NEXT_UPLOAD_API_BASE_URL}/upload-file`, formData, {
         headers: {
            "Content-Type": "multipart/form-data",
            env: "test",
         },
      });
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

// Expected return type
export const uploadMultipleFiles = async (files: File[], type: string): Promise<FileDetail[]> => {
   const formData = new FormData();

   // Match curl: field name is `upload` (not `files`)
   files.forEach((file: File) => {
      formData.append("upload", file);
   });

   // Match curl: 'type' is sent as plain string
   formData.append("type", type);

   const res = await axios.post(`${NEXT_UPLOAD_API_BASE_URL}/upload-file`, formData, {
      headers: {
         env: "test", // matches --header 'env: test'
         // 'Content-Type' should NOT be set manually — let Axios handle it with FormData
      },
      withCredentials: true, // only if your API requires cookies
   });

   const fileDetails = res?.data?.data;
   if (!Array.isArray(fileDetails)) {
      throw new Error("Upload response format invalid — expected array of fileDetails");
   }

   return fileDetails as FileDetail[];
};

// export const uploadMultipleFiles = async (files: File[], type: string): Promise<string[]> => {
//     try {
//         let formData = new FormData()
//         files?.forEach((file: File) => {
//             formData.append('files', file)
//         })

//         const url = `${NEXT_UPLOAD_API_BASE_URL}/upload-multi-file${type ? `?type=${type}` : ''}`;
//         const res = await axios.post<UploadResponse>(url, formData, {
//             headers: {
//                 'Content-Type': 'multipart/form-data',
//                 'env': 'test'
//             }
//         })

//         return res.data.data.fileDetails.map(file => file.path);
//     } catch (error: any) {
//         let message = error.response?.data?.message ?? error.message
//         throw new Error(message)
//     }
// }


export async function uploadS3File(
   files: File | File[],
   type: string
): Promise<any> {
   try {
      const isMultiple = Array.isArray(files);
      const filesArray = isMultiple ? files : [files];

      // 1. Get signed URLs for all files in a single, fast API call
      const response = await getUploadSignedURL({
         files: filesArray.map((file) => ({
            fileType: file.type,
            fileSize: file.size,
            fileName: file.name,
            folderName: type,
         })),
      });

      if (!response.success) {
         throw new Error(response.error || "Failed to get upload URL. Please try again.");
      }

      // 2. Upload all files to S3 in parallel
      const uploadedFiles = await Promise.all(
         filesArray.map(async (file, index) => {
            const fileData = response.data[index];
            if (!fileData) {
               throw new Error("Failed to get upload URL. Please try again.");
            }

            const buffer = Buffer.from(await file.arrayBuffer());
            await axios.put(fileData.url, buffer, {
               headers: { "Content-Type": file.type },
            });

            return { path: fileData.fileKey };
         })
      );

      // 3. Return string for single file, or array for multiple files
      return isMultiple ? uploadedFiles : uploadedFiles[0].path;
   } catch (error: any) {
      throw new Error(error.message);
   }
}
