import React, { useState, useMemo, useEffect } from 'react';
import { Dialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import PaginationCard from '@/components/common/PaginationCard';
import Loading from '@/app/[lng]/[webUser]/(mainLayout)/loading';
import { Checkbox } from '@/components/ui/checkbox';
import { useQuery, useMutation } from 'react-query';
import { getGuardList } from '@/actions/authAction';
import Loading2 from '@/components/common/loader2';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';

interface ProcessPayrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  t: (key: string) => string;
}

const currentMonth = new Date().toLocaleString('default', { month: 'long' });

const ProcessPayrollModal: React.FC<ProcessPayrollModalProps> = ({ isOpen, onClose, t }) => {
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [isAllSelected, setIsAllSelected] = useState(false);
  const [guardData, setGuardData] = useState<any[]>([]);
  const [total, setTotal] = useState(0);

  const queryKey = useMemo(
    () => ['guardList', currentPage, limit, searchText],
    [currentPage, limit, searchText]
  );

  // Fetch guard list
  const { isFetching, refetch: fetchGuardList } = useQuery(
    queryKey,
    async () => {
      const params = {
        search: searchText,
        page: currentPage,
        limit,
      };
      const response = await getGuardList(params);
      setGuardData(response.data || []);
      setTotal(response.meta?.total || 0);
      return response.data || [];
    },
    {
      enabled: isOpen,
      refetchOnWindowFocus: false,
      keepPreviousData: true,
    }
  );

  // Total pages for pagination
  const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

  // Handle search
  const handleSearchTransaction = () => {
    setCurrentPage(1);
    fetchGuardList();
  };

  // Handle select all
  const handleSelectAll = (isChecked: boolean) => {
    const currentPageIds = guardData.map((guard: any) => guard._id);
    if (isChecked) {
      setSelectedRows(
        new Set([...Array.from(selectedRows), ...currentPageIds])
      );
    } else {
      const updatedSet = new Set(selectedRows);
      currentPageIds.forEach((id) => updatedSet.delete(id));
      setSelectedRows(updatedSet);
    }
    setIsAllSelected(isChecked);
  };

  // Handle select one row
  const handleSelectRow = (rowId: string) => {
    setSelectedRows((prev) => {
      const updatedSet = new Set(prev);
      if (updatedSet.has(rowId)) {
        updatedSet.delete(rowId);
      } else {
        updatedSet.add(rowId);
      }
      return updatedSet;
    });
  };

  const isRowSelected = (rowId: string) => selectedRows.has(rowId);

  // Handle release payslips
  const handleReleasePayslips = async () => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to release payslips for selected employees?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, release",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (result.isConfirmed) {
      try {
        // Add your API call here
        // await releasePayslipsApi({ employeeIds: Array.from(selectedRows) });
        toast.success("Payslips released successfully.");
        setSelectedRows(new Set());
        fetchGuardList();
      } catch (error) {
        toast.error("Failed to release payslips.");
      }
    }
  };

  // Handle send payslips by email
  const handleSendPayslipsByEmail = async () => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to send payslips by email to selected employees?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, send",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (result.isConfirmed) {
      try {
        // Add your API call here
        // await sendPayslipsByEmailApi({ employeeIds: Array.from(selectedRows) });
        toast.success("Payslips sent by email successfully.");
        setSelectedRows(new Set());
        fetchGuardList();
      } catch (error) {
        toast.error("Failed to send payslips by email.");
      }
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setCurrentPage(1);
  };

  // Update selectAll if all rows are selected
  useEffect(() => {
    if (guardData && guardData.length > 0) {
      setIsAllSelected(selectedRows.size === guardData.length && guardData.every((guard: any) => selectedRows.has(guard._id)));
    } else {
      setIsAllSelected(false);
    }
  }, [selectedRows, guardData]);

  useEffect(() => {
    if (isOpen) {
      fetchGuardList();
    }
  }, [currentPage, limit, isOpen]);

  return (
    <Dialog open={isOpen} onClose={onClose} as="div" className="relative z-20 focus:outline-none">
      <DialogBackdrop className="fixed inset-0 bg-black/60" />
      <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel className="w-full max-w-6xl rounded-xl shadow-lg bg-white dark:bg-[#050505] backdrop-blur-2xl">
            <Card className="mb-6">
              <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                <CardTitle>{t('payroll.transaction_list') || 'Transaction List'}</CardTitle>
              </CardHeader>
              <div className="flex gap-2 px-4 xl:px-6 mb-4 justify-between items-center">
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={t('common.search') || 'Search by name...'}
                    onKeyDown={(ev: any) => {
                      if (ev.keyCode === 13) {
                        handleSearchTransaction();
                      }
                    }}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchText(e.target.value)}
                    type="search"
                    value={searchText}
                    className="rounded-end-0"
                  />
                </div>

                {selectedRows.size > 0 && (
                  <div className="flex gap-2">
                    <Button 
                      size="sm" 
                      onClick={handleReleasePayslips}
                      variant="default"
                    >
                      {t('payroll.release_payslips') || 'Release Payslips'}
                    </Button>
                    {/* <Button 
                      size="sm" 
                      onClick={handleSendPayslipsByEmail}
                      variant="outline"
                    >
                      {t('payroll.send_payslips_by_email') || 'Send Payslips by email'}
                    </Button> */}
                  </div>
                )}
              </div>
              <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="w-full">
                  <div className="mb-4">
                    {isFetching ? (
                      <Loading2 />
                    ) : ( 
                      <Table>
                        <THead>
                          <TR>
                            <TH className="w-[50px]">
                              <Checkbox
                                id="select-all"
                                checked={isAllSelected}
                                onCheckedChange={(value) => handleSelectAll(!!value)}
                                aria-label="Select all"
                                className="ml-1.5"
                              />
                            </TH>
                            <TH>{t('payroll.employee_name') || 'Employee Name'}</TH>
                            <TH>{t('payroll.department') || 'Department'}</TH>
                            <TH>{t('payroll.job_title') || 'Job Title'}</TH>
                            <TH>{t('payroll.email') || 'Email'}</TH>
                            <TH>{t('payroll.month') || 'Month'}</TH>
                            <TH>{t('payroll.payslip_release') || 'Payslip Release'}</TH>
                            <TH>{t('payroll.email_sent') || 'Email Sent'}</TH>
                          </TR>
                        </THead>
                        <TBody>
                          {guardData && guardData.length > 0 ? (
                            guardData.map((guard: any, index: number) => (
                              <TR key={guard._id}>
                                <TD>
                                  <Checkbox
                                    id={`select-row-${index}`}
                                    checked={isRowSelected(guard._id)}
                                    onCheckedChange={() => handleSelectRow(guard._id)}
                                    aria-label={`Select row ${index}`}
                                  />
                                </TD>
                                <TD>{guard.name}</TD>
                                <TD>{guard.department || '-'}</TD>
                                <TD>{guard.jobTitle || '-'}</TD>
                                <TD>{guard.email}</TD>
                                <TD>{currentMonth}</TD>
                                <TD>{guard.payslipReleased ? 'Yes' : 'No'}</TD>
                                <TD>{guard.emailSent ? 'Yes' : 'No'}</TD>
                              </TR>
                            ))
                          ) : (
                            <TR>
                              <TD colSpan={8} className="h-24 text-center">
                                {t('common.data_not_found') || 'Data not found'}
                              </TD>
                            </TR>
                          )}
                        </TBody>
                      </Table>
                    )}
                  </div>
                  {guardData && guardData.length > 0 && (
                    <div className="flex items-center justify-between px-4 py-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600">{t('common.rows_per_page') || 'Rows per page'}:</span>
                        <Select onValueChange={(value) => handleLimitChange(Number(value))} defaultValue={String(limit)}>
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
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
};

export default ProcessPayrollModal; 