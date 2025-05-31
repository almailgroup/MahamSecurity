"use client"
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import clsx from "clsx"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { useMemo, useState } from "react"
import AttendanceListItem from "./AttendanceListItem"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useQuery } from "react-query"
import { handleApiError } from "@/lib/validation"
import { attendanceListApi } from "@/actions/attendanceAction"
import Loading2 from "../loader2"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sitesList } from "@/actions/siteAction"
import { getGuardList } from "@/actions/authAction"

const monthList = [
  { id: 1, name: "Jan" },
  { id: 2, name: "Feb" },
  { id: 3, name: "Mar" },
  { id: 4, name: "Apr" },
  { id: 5, name: "May" },
  { id: 6, name: "Jun" },
  { id: 7, name: "Jul" },
  { id: 8, name: "Aug" },
  { id: 9, name: "Sep" },
  { id: 10, name: "Oct" },
  { id: 11, name: "Nov" },
  { id: 12, name: "Dec" },
]

const yearList = [
  { id: 2022, name: "2022" },
  { id: 2023, name: "2023" },
  { id: 2024, name: "2024" },
  { id: 2025, name: "2025" },
]

const AttendanceList = ({ t }: { t: (key: string) => string }) => {
  const [searchText, setSearchText] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [limit, setLimit] = useState(30)
  const [total, setTotal] = useState(0)
  const [siteId, setSiteId] = useState<string>("");
  const [guardId, setGuardId] = useState<string>("");

  const { data: siteData } = useQuery(
    useMemo(() => ["siteList",], []),
    async () => {
      const response = await sitesList({})
      if (response?.status == 2) {
        handleApiError(response)
      }
      return response?.data
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    },
  )

  const { data: guardData } = useQuery(
    useMemo(() => ["guard-list"], []),
    async () => {
      const response = await getGuardList({})
      return response?.data
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    },
  )

  const {
    data: attendanceList,
    isFetching,
    refetch,
  } = useQuery(
    useMemo(
      () => ["attendance-list", currentPage, limit, searchText, siteId, guardId],
      [currentPage, limit, searchText, siteId, guardId],
    ),
    async () => {
      const response = await attendanceListApi({
        search: searchText,
        page: currentPage,
        limit: limit,
        siteId: siteId,
        guardId: guardId,
      })
      console.log("Attendance List Response:", response)

      if (response?.status == 2) {
        handleApiError(response)
      }
      setTotal(response.meta.total)
      return response.data
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    },
  )

  const currentYear = new Date().getFullYear()
  const currentMonth = new Date().getMonth() + 1
  const [selectYear, setSelectYear] = useState(currentYear.toString())
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)

  return (
    <Card className="border-solid shadow-sm">
      <div className="flex flex-col h-full overflow-hidden">
        <CardContent className="p-0">
          {/* Month/Year Filter */}
          <div className="bg-white p-4 border-b">
            <div className="flex items-center justify-between sm:flex-row flex-col-reverse gap-2">
              <div className="flex items-center gap-2">
                <Select
                  value={guardId}
                  onValueChange={(value: string) => {
                    setGuardId(value === "all" ? "" : value);
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="input-class text-muted w-[160px]">
                    <SelectValue placeholder={t("scheduling.select_guard")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all">All</SelectItem>{" "}
                      {guardData?.map((guard: any) => (
                        <SelectItem key={guard._id} value={guard._id} className="text-sm">
                          {guard.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Select
                  value={siteId}
                  onValueChange={(value: string) => {
                    setSiteId(value === "all" ? "" : value);
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="input-class text-muted w-[160px]">
                    <SelectValue placeholder={t("shifting.select_site")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all">All</SelectItem>{" "}
                      {siteData?.map((site: any) => (
                        <SelectItem key={site._id} value={site._id} className="text-sm">
                          {site.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end gap-2">
                <div className="flex items-center gap-1 overflow-auto hidden-scrollbar">
                  {monthList.map((month) => (
                    <Button
                      size={"sm"}
                      key={month.id}
                      className={clsx(
                        "text-primary hover:text-white shadow-none",
                        selectedMonth === month.id ? "bg-blue-500 text-white" : "bg-[#e3e4f5] text-primary",
                      )}
                      onClick={() => setSelectedMonth(month.id)}
                    >
                      {month.name}
                    </Button>
                  ))}
                </div>
                <Listbox value={selectYear} onChange={setSelectYear}>
                  <ListboxButton
                    className={clsx(
                      "relative block rounded-lg bg-white/5 border border-border text-left text-sm/6 w-[150px] p-2 py-1.5 flex-shrink-0",
                      "focus:outline-none",
                    )}
                  >
                    {selectYear}
                    <span className="absolute right-3 top-1/2 -translate-y-1/2">
                      <ChevronDownIcon className="size-4" />
                    </span>
                  </ListboxButton>
                  <ListboxOptions
                    anchor="bottom"
                    transition
                    className={clsx(
                      "w-[150px] rounded-xl shadow-custom border bg-white p-1",
                      "transition duration-100 ease-in",
                    )}
                  >
                    {yearList.map((year) => (
                      <ListboxOption
                        key={year.id}
                        value={year.name}
                        className="group text-dark bg-white flex cursor-pointer items-center justify-between gap-2 rounded-md py-1.5 px-2 select-none hover:bg-primary/10 data-[selected]:bg-primary/20"
                      >
                        <div className="flex items-center gap-1.5">
                          <div className="text-xs font-medium">{year.name}</div>
                        </div>
                        <CheckIcon className="invisible size-4 text-primary group-data-[selected]:visible" />
                      </ListboxOption>
                    ))}
                  </ListboxOptions>
                </Listbox>
              </div>
            </div>
          </div>

          <div className="flex-grow overflow-hidden">
            <div className="h-full overflow-auto">
              <div className="h-full flex flex-col min-w-[960px]">
                {/* Table Header */}
                <div className="header w-full flex bg-gray-50 text-gray-700 font-semibold text-sm py-3 border-b">
                  <div className="w-[24%] px-3.5">Date</div>
                  <div className="w-[18%] px-3.5">Guard Name</div>
                  <div className="w-[15%] px-3.5">Site Name</div>
                  <div className="w-[15%] text-center">Attendance Visual</div>
                  <div className="w-[20%] text-center">Effective Hours</div>
                  <div className="w-[20%] text-center">Gross Hours</div>
                  <div className="w-[10%] text-center">Log</div>
                </div>

                {/* Table Body */}
                <div className="h-full flex-grow overflow-y-auto">
                  {isFetching ? (
                    <div className="flex justify-center items-center py-10">
                      {/* <div className="text-gray-500">Loading...</div> */}
                      <Loading2 />
                    </div>
                  ) : attendanceList && attendanceList.length > 0 ? (
                    attendanceList
                      .slice(0, limit)
                      .map((attendance: any) => <AttendanceListItem key={attendance._id} attendanceData={attendance} />)
                  ) : (
                    <div className="body w-full flex gap-2 text-muted border-b border-border cursor-pointer text-sm font-medium hover:bg-primary/5 relative justify-center items-center">
                      <p className="text-xl font-bold text-gray-400 text-center mt-10 mb-10">No Attendance Found</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  )
}

export default AttendanceList
