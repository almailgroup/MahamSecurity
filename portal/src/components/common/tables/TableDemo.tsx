import { ContentLayout } from "@/components/layout/contentLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ImagePath } from "@/Constant";
import { Edit, Trash2 } from "lucide-react";
import Image from "next/image";

type Props = {};

const data = [
  {
    profile: `${ImagePath}/avatar/Avatar1.jpg`,
    name: "Carlos Daley",
    created: "15 Nov, 2024",
    total: "$9,095",
    profit: "$1,254",
    status: "Shipped",
  },
  {
    profile: `${ImagePath}/avatar/Avatar2.jpg`,
    name: "Dorothy Young",
    created: "14 Nov, 2024",
    total: "$8,564",
    profit: "$973",
    status: "Confirmed",
  },
  {
    profile: `${ImagePath}/avatar/Avatar3.jpg`,
    name: "Greg Woody",
    created: "13 Nov, 2024",
    total: "$7,985",
    profit: "$852",
    status: "Pending",
  },
  {
    profile: `${ImagePath}/avatar/Avatar4.jpg`,
    name: "Deborah Rosol",
    created: "12 Nov, 2024",
    total: "$7,362",
    profit: "$793",
    status: "Rejected",
  },
  {
    profile: `${ImagePath}/avatar/Avatar5.jpg`,
    name: "Kendall Allen",
    created: "11 Nov, 2024",
    total: "$6,597",
    profit: "$674",
    status: "Shipped",
  },
];

const TableDemo = ({ }: Props) => {
  return (
    <ContentLayout title="Tables">
      <Card>
        <Table>
          <THead>
            <TR>
              <TH>Id</TH>
              <TH>Customer</TH>
              <TH>Created</TH>
              <TH>Total</TH>
              <TH>Profit</TH>
              <TH>Status</TH>
              <TH>Action</TH>
            </TR>
          </THead>
          <TBody>
            {data?.map((item, index) => (
              <TR key={index}>
                <TD>{index + 1}</TD>
                <TD className="flex items-center gap-3">
                  <Image
                    src={item.profile}
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <span>{item.name}</span>
                </TD>
                <TD>{item.created}</TD>
                <TD>{item.total}</TD>
                <TD>{item.profit}</TD>
                <TD>
                  {item.status == "Shipped" ? (
                    <Badge variant={"lightPrimary"}>{item.status}</Badge>
                  ) : item.status == "Confirmed" ? (
                    <Badge variant={"lightSuccess"}>{item.status}</Badge>
                  ) : item.status == "Pending" ? (
                    <Badge variant={"lightWarning"}>{item.status}</Badge>
                  ) : (
                    <Badge variant={"lightDanger"}>{item.status}</Badge>
                  )}
                </TD>
                <TD className="flex">
                  <Button size={"icon-sm"} variant={"lightPrimary"} className="mx-1">
                    <Edit size={20} />
                  </Button>
                  <Button size={"icon-sm"} variant={"lightDanger"} className="mx-1">
                    <Trash2 size={20} />{" "}
                  </Button>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </ContentLayout>
  );
};

export default TableDemo;
