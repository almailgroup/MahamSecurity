"use client"

import React, { useState, useMemo } from "react"
import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import PaginationCard from "@/components/common/PaginationCard"
import { Checkbox } from "@/components/ui/checkbox"
import { useMutation, useQuery } from "react-query"
import Loading2 from "@/components/common/loader2"
import { payrollGuardList, updateBonusOvertime } from "@/actions/payrollAction"
import { handleApiError } from "@/lib/validation"
import { toast } from "react-toastify"
import { useFormik, FormikProvider } from "formik"
import { Loader, X } from "lucide-react"
import { SearchInput } from "@/components/ui/search-input"
import moment from "moment"
import { formatYear } from "@/utils/numeralUtils"

interface BonusModalProps {
    isOpen: boolean
    onClose: () => void
    selectedYear: number
    selectedMonth: number
    t: (key: string) => string
}

interface GuardBonusOvertime {
    id: string
    bonus: number
    overTime: number
}

// Helper function to convert minutes to hours and minutes format
const formatMinutesToHoursAndMinutes = (totalMinutes: number): string => {
    if (!totalMinutes || totalMinutes === 0) return ""

    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60

    if (hours === 0) {
        return `(${minutes}m)`
    } else if (minutes === 0) {
        return `(${hours}h)`
    } else {
        return `(${hours}h:${minutes}m)`
    }
}

const BonusOvertimeModal: React.FC<BonusModalProps> = ({ isOpen, onClose, selectedYear, selectedMonth, t }) => {
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)
    const [selected, setSelected] = useState<string[]>([])
    const [selectAll, setSelectAll] = useState(false)
    const [btnLoading, setBtnLoading] = useState(false)

    // Fetch guard list
    const {
        data: guardData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["payroll-guard-list", currentPage, limit, selectedMonth, selectedYear],
            [currentPage, limit, selectedMonth, selectedYear],
        ),
        async () => {
            const params = {
                search: searchText,
                page: currentPage,
                limit,
                month: selectedMonth,
                year: selectedYear,
            }
            const response = await payrollGuardList(params)
            setTotal(response.meta?.total || 0)
            return response.data || []
        },
        {
            enabled: isOpen,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        },
    )

    const isEnablePayslip = guardData?.filter((data: any) => data.payslipReleased == false)

    const { mutateAsync: updateBonusOvertimeApi } = useMutation(
        async (data: any) => {
            return await updateBonusOvertime(data)
        },
        {
            onSuccess: (data) => {

                const errorStatus = data?.status
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError)
                } else {
                    const message = data?.message
                    toast.success(message)
                    refetch()
                    setSelected([])
                    setSelectAll(false)
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                setBtnLoading(false)
                toast.error("Failed to update bonus and overtime")
            },
        },
    )

    // Initialize form with guard data
    const initialValues = useMemo(() => {
        const guardValues: { [key: string]: GuardBonusOvertime } = {}

        if (guardData && guardData.length > 0) {
            guardData.forEach((guard: any) => {
                guardValues[guard._id] = {
                    id: guard._id,
                    bonus: guard?.salaryData?.bonus || 0,
                    overTime: guard?.salaryData?.overtimeMinutes || guard?.overtimeMinutes || 0,
                }
            })
        }

        return guardValues
    }, [guardData])

    const formik = useFormik({
        enableReinitialize: true,
        initialValues,
        validateOnBlur: false,
        onSubmit: async (values) => {
            setBtnLoading(true)
            try {
                // Filter only selected guards and prepare payload
                const selectedGuardData = selected
                    .map((guardId) => {
                        const guardData = values[guardId]
                        if (!guardData) return null

                        const payload: any = {
                            id: guardData.id,
                            bonus: +guardData.bonus || 0,
                            overTime: +guardData.overTime || 0
                        }

                        return payload
                    })
                    .filter(Boolean)

                const payload = {
                    month: selectedMonth,
                    year: selectedYear,
                    guards: selectedGuardData,
                }
                await updateBonusOvertimeApi(payload)
            } catch (error) {
                setBtnLoading(false)
            }
        },
    })

    const { handleSubmit, setFieldError, setFieldValue, values, errors, resetForm, setErrors } = formik


    // Helper function to check if field should be disabled
    const isFieldDisabled = (guardId: string) => {
        const isSelected = selected.includes(guardId)
        const guard = guardData?.find((g: any) => g._id === guardId)
        const payslipReleased = guard?.payslipReleased || false

        return !isSelected || payslipReleased
    }

    // Total count for pagination
    const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit])

    const handlePageChange = (page: number) => {
        setCurrentPage(page)
    }

    const handleLimitChange = (limit: Number) => {
        setLimit(+limit);
    };

    // Handle search
    const handleSearchTransaction = () => {
        setCurrentPage(1)
        refetch();
    }

    // Handle select all (only non-payslip-released guards)
    const handleSelectAll = (checked: boolean) => {
        if (checked && guardData) {
            const selectableGuards = guardData.filter((guard: any) => !guard.payslipReleased).map((g: any) => g._id)
            setSelected(selectableGuards)
            setSelectAll(selectableGuards.length === guardData.filter((g: any) => !g.payslipReleased).length)
        } else {
            setSelected([])
            setSelectAll(false)
        }
    }

    // Handle select one
    const handleSelectOne = (id: string, checked: boolean) => {
        const guard: any = values[id]

        // Don't allow selection if payslip is released
        if (guard?.payslipReleased) {
            return
        }

        if (checked) {
            setSelected((prev) => [...prev, id])
        } else {
            setSelected((prev) => prev.filter((sid) => sid !== id))

            // Clear errors for this specific guard by creating a new errors object without this guard's errors
            const newErrors = { ...errors }
            if (newErrors[id]) {
                delete newErrors[id]
            }
            // Force update the errors state
            setErrors(newErrors)

            // Reset the form values for this guard to their original state
            const guard = guardData?.find((g: any) => g._id === id)
            if (guard) {
                setFieldValue(`${id}.bonus`, guard?.salaryData?.bonus || "")
                setFieldValue(`${id}.overTime`, guard?.salaryData?.overtimeMinutes || guard?.overtimeMinutes)
            }

            // Trigger validation for remaining selected items to ensure consistency
            setTimeout(() => {
                formik.validateForm()
            }, 0)
        }
    }

    // Update selectAll if all selectable rows are selected
    React.useEffect(() => {
        if (guardData && guardData.length > 0) {
            const selectableGuards = guardData.filter((guard: any) => !guard.payslipReleased)
            const selectedSelectableGuards = selected.filter((id) => {
                const guard = guardData.find((g: any) => g._id === id)
                return guard && !guard.payslipReleased
            })

            setSelectAll(selectableGuards.length > 0 && selectedSelectableGuards.length === selectableGuards.length)
        } else {
            setSelectAll(false)
        }
    }, [selected, guardData])


    const handleFieldChange = (guardId: string, field: "bonus" | "overTime", value: string) => {
        // For overtime, only allow positive integers (minutes)
        if (field === "overTime") {
            const regex = /^\d*$/; // Only digits
            if (value === "" || regex.test(value)) {
                setFieldValue(`${guardId}.${field}`, value);
            }
        } else {
            if (value === "") {
                setFieldValue(`${guardId}.${field}`, value);
                return;
            }

            const [intPart, decimalPart] = value.split(".");

            const isIntegerValid = intPart.length <= 5 && /^\d+$/.test(intPart);
            const isDecimalValid = !decimalPart || /^\d{0,2}$/.test(decimalPart);
            const isWholeNumber = /^(\d+)(\.\d*)?$/.test(value);

            if (isWholeNumber && isIntegerValid && isDecimalValid) {
                setFieldValue(`${guardId}.${field}`, value);
            }
        }
    }

    const handleClose = () => {
        onClose()
        resetForm()
        setSelected([])
        setSelectAll(false)
        setBtnLoading(false)
        setSearchText("")
        setCurrentPage(1)
    }

    return (
        <Dialog open={isOpen} onClose={() => { }} as="div" className="relative z-20 focus:outline-none">
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10">
                <div className="flex items-center justify-center">
                    <DialogPanel className="h-screen w-screen shadow-lg bg-white dark:bg-[#050505] backdrop-blur-2xl overflow-hidden">
                        <Card className="mb-6 h-full border-0">
                            <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                                <CardTitle>
                                    {t("bank_details.bonus_and_overtime_modal")} - {moment().month(selectedMonth - 1).format("MMMM")}, {formatYear(selectedYear)}
                                </CardTitle>
                                <Button
                                    onClick={handleClose}
                                    variant="outline"
                                    className="absolute end-4 top-4 w-8 h-8 p-0 rounded-lg"
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </CardHeader>

                            <div className="p-4 xl:p-6">
                                <Card className="">
                                    <div className="flex gap-2 p-4 xl:px-6 justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            {selected?.length > 0 && (
                                                <FormikProvider value={formik}>
                                                    <Button
                                                        size="sm"
                                                        // disabled={selected.length === 0 || btnLoading}
                                                        disabled={btnLoading}
                                                        onClick={() => handleSubmit()}
                                                        type="button"
                                                    >
                                                        {btnLoading ? <Loader className="w-4 h-4 animate-spin mr-2" /> : null}
                                                        {t("auth.save") || "Save"}
                                                    </Button>
                                                </FormikProvider>
                                            )}

                                        </div>
                                        <div className="flex items-center gap-2 py-2">
                                            <SearchInput
                                                placeholder={t("common.search")}
                                                value={searchText}
                                                onChange={setSearchText}
                                                onSearch={handleSearchTransaction}
                                                className="w-60"
                                                onClear={() => {
                                                    setSearchText("")
                                                    setCurrentPage(1)
                                                    setTimeout(() => {
                                                        refetch()
                                                    }, 0)
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0 overflow-auto">
                                        <div className="w-full">
                                            <div className="mb-4">
                                                {isFetching ? (
                                                    <Loading2 />
                                                ) : (
                                                    <FormikProvider value={formik}>
                                                        <div className="max-h-[calc(100vh-250px)] xl:max-h-[calc(100vh-300px)] overflow-y-auto">
                                                            <Table>
                                                                <THead>
                                                                    <TR>
                                                                        {guardData && guardData.length > 0 && isEnablePayslip.length > 0 && (
                                                                            <TH>
                                                                                <Checkbox checked={selectAll} onCheckedChange={handleSelectAll} className="ml-1.5" />
                                                                            </TH>
                                                                        )}
                                                                        <TH>{t("guard_module.guard_name") || "Guard Name"}</TH>
                                                                        <TH>{t("guard_module.guard_email") || "Email"}</TH>
                                                                        <TH>{t("payroll.bonus")}</TH>
                                                                        <TH>{t("bank_details.overtime")}</TH>
                                                                    </TR>
                                                                </THead>
                                                                <TBody>
                                                                    {guardData && guardData.length > 0 ? (
                                                                        guardData.map((guard: any) => {
                                                                            const isSelected = selected.includes(guard._id)
                                                                            const guardValues = values[guard._id] || {}
                                                                            const payslipReleased = guard.payslipReleased || false // Get from API data
                                                                            const isDisabled = isFieldDisabled(guard._id)
                                                                            const overtimeMinutes = Number(guardValues.overTime) || 0
                                                                            const timeFormat = formatMinutesToHoursAndMinutes(overtimeMinutes)

                                                                            return (
                                                                                <TR
                                                                                    key={guard._id}
                                                                                    className={payslipReleased ? "bg-gray-50 dark:bg-gray-800/50" : ""}
                                                                                >
                                                                                    {guardData && guardData.length > 0 && isEnablePayslip.length > 0 && (
                                                                                        <TD>
                                                                                            {guard.payslipReleased == false ? (
                                                                                                <Checkbox
                                                                                                    checked={isSelected}
                                                                                                    onCheckedChange={(checked) => handleSelectOne(guard._id, !!checked)}
                                                                                                    disabled={payslipReleased}
                                                                                                    className={payslipReleased ? "opacity-50" : ""}
                                                                                                />
                                                                                            ) : (
                                                                                                null
                                                                                            )}
                                                                                        </TD>
                                                                                    )}

                                                                                    <TD className={payslipReleased ? "text-gray-500" : ""}>{guard?.name ?? "-"}</TD>
                                                                                    <TD className={payslipReleased ? "text-gray-500" : ""}>{guard?.email ?? "-"}</TD>

                                                                                    <TD>
                                                                                        <div>
                                                                                            <Input
                                                                                                type="text"
                                                                                                value={guardValues.bonus || ""}
                                                                                                onChange={(e) => handleFieldChange(guard._id, "bonus", e.target.value)}
                                                                                                placeholder={t("bank_details.enter_bonus")}
                                                                                                disabled={isDisabled}
                                                                                                className={`${isDisabled ? "opacity-50" : ""}`}
                                                                                            />
                                                                                        </div>
                                                                                    </TD>

                                                                                    <div className="flex items-center gap-2 mt-2.5">
                                                                                        <Input
                                                                                            type="text"
                                                                                            value={guardValues.overTime || ""}
                                                                                            onChange={(e) => handleFieldChange(guard._id, "overTime", e.target.value)}
                                                                                            placeholder={t("salary.overtime_minutes")}
                                                                                            min={0}
                                                                                            disabled={isDisabled}
                                                                                            className={`${isDisabled ? "opacity-50" : ""}`}
                                                                                            onInput={(e) => {
                                                                                                const value = e.currentTarget.value;
                                                                                                if (value.length > 5) {
                                                                                                    e.currentTarget.value = value.slice(0, 5);
                                                                                                }
                                                                                            }}
                                                                                        />

                                                                                        <span className="text-sm text-gray-500">{timeFormat}</span>
                                                                                    </div>

                                                                                </TR>
                                                                            )
                                                                        })
                                                                    ) : (
                                                                        <TR>
                                                                            <TD colSpan={6} className="h-24 text-center">
                                                                                {t("common.data_not_found") || "Data not found"}
                                                                            </TD>
                                                                        </TR>
                                                                    )}
                                                                </TBody>
                                                            </Table>
                                                        </div>
                                                    </FormikProvider>
                                                )}
                                            </div>

                                            {guardData && guardData.length > 0 && (
                                                <div className="flex items-center justify-between px-4 py-2 border-t">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm text-gray-600">{t("common.rows_per_page") || "Rows per page"}</span>
                                                        <Select
                                                            onValueChange={(value) => handleLimitChange(Number(value))}
                                                            defaultValue={String(limit)}
                                                        >
                                                            <SelectTrigger className="w-[100px]">
                                                                <SelectValue placeholder={String(limit)} />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="10">10</SelectItem>
                                                                <SelectItem value="20">20</SelectItem>
                                                                <SelectItem value="30">30</SelectItem>
                                                                <SelectItem value="40">40</SelectItem>
                                                                <SelectItem value="50">50</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div>
                                                        <PaginationCard
                                                            totalCount={total}
                                                            currentPage={currentPage}
                                                            totalPages={totalPages}
                                                            onPageChange={handlePageChange}
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </Card>
                    </DialogPanel>
                </div >
            </div >
        </Dialog >
    )
}

export default BonusOvertimeModal
