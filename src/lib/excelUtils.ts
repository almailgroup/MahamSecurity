import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

// Excel download utility function
export const downloadExcel = (data: any[], filename = "data.xlsx") => {
   // Convert JSON data to worksheet
   const worksheet = XLSX.utils.json_to_sheet(data);

   // Create a new workbook and append the worksheet
   const workbook = XLSX.utils.book_new();
   XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

   // Generate Excel file buffer
   const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });

   // Save the file
   const file = new Blob([excelBuffer], { type: "application/octet-stream" });
   saveAs(file, filename);
};
