import { DataTable } from "@/components/common/tables/DataTable";
import { ColumnDef } from "@tanstack/react-table";

type Props = {
};

// Define your data type
type DataType = {
  id: number;
  name: string;
  // Add other fields as needed
};

// Define your columns
const columns: ColumnDef<DataType>[] = [
  {
    accessorKey: "id",
    header: "ID",
  },
  {
    accessorKey: "name",
    header: "Name",
  },
];

// Sample data
const data: DataType[] = [
  { id: 1, name: "Item 1" },
  { id: 2, name: "Item 2" },
];

const Page = ({}: Props) => {
  return (
    <DataTable 
      columns={columns}
      data={data}
    />
  )
}

export default Page