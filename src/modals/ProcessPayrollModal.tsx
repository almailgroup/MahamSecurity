import React, { useState, useMemo } from 'react';
import { Dialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import PaginationCard from '@/components/common/PaginationCard';
import Loading from '@/app/[lng]/[webUser]/(mainLayout)/loading';
import { Checkbox } from '@/components/ui/checkbox';
import { useQuery } from 'react-query';
import { getGuardList } from '@/actions/authAction';
import Loading2 from '@/components/common/loader2';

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
  const [selected, setSelected] = useState<string[]>([]);
  const [selectAll, setSelectAll] = useState(false);

  // Fetch guard list
  const { data: guardData, isFetching } = useQuery(
    useMemo(() => ['guardList', currentPage, limit, searchText], [currentPage, limit, searchText]),
    async () => {
      const params = {
        search: searchText,
        page: currentPage,
        limit,
      };
      const response = await getGuardList(params);
      return response.data || [];
    },
    {
      enabled: isOpen,
      refetchOnWindowFocus: false,
      keepPreviousData: true,
    }
  );

  // Total count for pagination
  const total = guardData?.length || 0;
  const totalPages = Math.ceil(total / limit);

  // Handle search
  const handleSearchTransaction = () => {
    setCurrentPage(1);
  };

  // Handle select all
  const handleSelectAll = (checked: boolean) => {
    setSelectAll(checked);
    if (checked && guardData) {
      setSelected(guardData.map((g: any) => g._id));
    } else {
      setSelected([]);
    }
  };

  // Handle select one
  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelected((prev) => [...prev, id]);
    } else {
      setSelected((prev) => prev.filter((sid) => sid !== id));
    }
  };

  // Update selectAll if all rows are selected
  React.useEffect(() => {
    if (guardData && guardData.length > 0) {
      setSelectAll(selected.length === guardData.length);
    } else {
      setSelectAll(false);
    }
  }, [selected, guardData]);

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
                  <Button size="sm" disabled={selected.length === 0}>{t('payroll.release_payslips') || 'Release Payslips'}</Button>
                  <Button size="sm" disabled={selected.length === 0}>{t('payroll.send_payslips_by_email') || 'Send Payslips by email'}</Button>
                </div>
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
                            <TH><Checkbox checked={selectAll} onCheckedChange={handleSelectAll} /></TH>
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
                                    checked={selected.includes(guard._id)}
                                    onCheckedChange={(checked) => handleSelectOne(guard._id, !!checked)}
                                  />
                                </TD>
                                <TD>{guard.name}</TD>
                                <TD>{guard.department || '-'}</TD>
                                <TD>{guard.jobTitle || '-'}</TD>
                                <TD>{guard.email}</TD>
                                <TD>{currentMonth}</TD>
                                <TD>{guard.payslipReleased ? 'true' : 'false'}</TD>
                                <TD>{guard.emailSent ? 'true' : 'false'}</TD>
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
                        <Select onValueChange={(value) => setLimit(Number(value))} defaultValue={String(limit)}>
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
                          onPageChange={setCurrentPage}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            {/* <div className="flex justify-end gap-2 mt-2">
              <Button variant="secondary" onClick={onClose}>{t('common.close') || 'Close'}</Button>
            </div> */}
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
};

export default ProcessPayrollModal; 