import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/manage_payslips_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/logic/manage_payslips_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/logic/manage_payslips_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/logic/manage_payslips_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/manage_payslips_args.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/payroll_penalty_list/payroll_penalty_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ManagePayslipsView extends StatelessWidget {
  final ManagePayslipsArgs? args;

  const ManagePayslipsView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) =>
          ManagePayslipsBloc(
              userRepository: RepositoryProvider.of(context),
              loadingHandler: LoadingDialogHandler(context: context),
              assigneeUserType: args?.assigneeUserType,
            )
            ..add(GetMonthlyStatusData())
            ..add(GetDashboardSummary()),
      child: const _ManagePayslipsView(),
    );
  }
}

class _ManagePayslipsView extends StatefulWidget {
  const _ManagePayslipsView();

  @override
  State<_ManagePayslipsView> createState() => _ManagePayslipsViewState();
}

class _ManagePayslipsViewState extends State<_ManagePayslipsView> {
  late DateTime? joinDate;
  final ScrollController _scrollController = ScrollController();
  bool _scrolled = false;
  LocalStorageService pref = DependencyHelper.instance<LocalStorageService>();

  @override
  void initState() {
    final userData = pref.userData;
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    joinDate = DateTime.parse(userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '');
    super.initState();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _scrollToSelectedMonth(List<MonthlyStatusResponse> list, int? selectedMonth, int? selectedYear) {
    if (_scrolled || selectedMonth == null || selectedYear == null) return;
    final index = list.indexWhere(
      (e) =>
          e.month == selectedMonth &&
          e.year == selectedYear &&
          (joinDate == null || !DateTime(e.year!, e.month!).isBefore(DateTime(joinDate!.year, joinDate!.month))),
    );
    if (index != -1) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _scrollController.animateTo(
          index * 126.0,
          duration: const Duration(milliseconds: 600),
          curve: Curves.easeInOut,
        );
        _scrolled = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final textTheme = context.textTheme;
    final payslipsBloc = context.watch<ManagePayslipsBloc>();
    final state = payslipsBloc.state;
    final isSiteSupervisorPayroll = payslipsBloc.assigneeUserType == UserType.siteSupervisor.value;
    final monthlyStatusList = context.select<ManagePayslipsBloc, List<MonthlyStatusResponse>?>(
      (value) => value.state.monthlyStatus,
    );

    return Scaffold(
      appBar: CustomAppBar(title: localizations.managePayslips),
      body: ((monthlyStatusList ?? []).isEmpty || state.isMonthlyStatusLoading)
          ? SafeArea(
              child: EmptyStateView<ManagePayslipsBloc>(
                onRetry: () => context.read<ManagePayslipsBloc>().add(RefreshPage()),
                loadingWidget: const ManagePayslipShimmer(),
                placeholder: const ManagePayslipShimmer(),
              ),
            )
          : SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: PaddingValue.large,
                    child: Column(
                      children: [
                        BlocSelector<ManagePayslipsBloc, ManagePayslipsState, int?>(
                          selector: (state) => state.selectedYear,
                          builder: (context, selectedYear) {
                            return InkWell(
                              onTap: () async {
                                final selectedYearFromBottomSheet = await _showYearBottomSheet(
                                  context: context,
                                  selectedYear: selectedYear ?? DateTime.now().year,
                                );
                                if (selectedYearFromBottomSheet != null && context.mounted) {
                                  context.read<ManagePayslipsBloc>().add(SelectYear(selectedYearFromBottomSheet));
                                }
                              },
                              child: Container(
                                decoration: BoxDecoration(
                                  color: context.colorScheme.primary,
                                  borderRadius: ShapeBorderRadius.medium,
                                ),
                                child: Padding(
                                  padding: PaddingValue.medium,
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(
                                        selectedYear.toString(),
                                        style: textTheme.titleLarge?.copyWith(color: context.colorScheme.onPrimary),
                                      ),
                                      const Gap(Spacing.xSmall),
                                      SvgImageFromAsset(SvgIcons.icnArrowDown, color: context.colorScheme.onPrimary),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  BlocSelector<
                    ManagePayslipsBloc,
                    ManagePayslipsState,
                    ({
                      List<MonthlyStatusResponse>? monthlyStatus,
                      bool isMonthlyStatusLoading,
                      int? selectedMonth,
                      int? selectedYear,
                    })
                  >(
                    selector: (state) => (
                      monthlyStatus: state.monthlyStatus,
                      isMonthlyStatusLoading: state.isMonthlyStatusLoading,
                      selectedMonth: state.selectedMonth,
                      selectedYear: state.selectedYear,
                    ),
                    builder: (context, state) {
                      final monthlyStatus = state.monthlyStatus;
                      final selectedMonth = state.selectedMonth;
                      final selectedYear = state.selectedYear;
                      final filteredMonthlyStatusList = (monthlyStatus ?? []).where((month) {
                        final itemDate = DateTime(month.year ?? 0, month.month ?? 1);
                        return joinDate == null || !itemDate.isBefore(DateTime(joinDate!.year, joinDate!.month));
                      }).toList();

                      _scrolled = false;
                      _scrollToSelectedMonth(filteredMonthlyStatusList, selectedMonth, selectedYear);

                      return SizedBox(
                        height: 120,
                        child: ListView.separated(
                          separatorBuilder: (context, index) => const Gap(Spacing.medium),
                          controller: _scrollController,
                          scrollDirection: Axis.horizontal,
                          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                          itemCount: filteredMonthlyStatusList.length,
                          itemBuilder: (context, index) {
                            final item = filteredMonthlyStatusList[index];
                            final isSelected = item.month == selectedMonth && item.year == selectedYear;
                            return GestureDetector(
                              onTap: () {
                                if (item.month! <= DateTime.now().month) {
                                  context.read<ManagePayslipsBloc>().add(
                                    SelectMonth(month: item.month!, year: item.year!),
                                  );
                                }
                              },
                              child: MonthStatusCard(data: item, isSelected: isSelected),
                            );
                          },
                        ),
                      );
                    },
                  ),
                  Padding(
                    padding: PaddingValue.large,
                    child: Column(
                      children: [
                        IntrinsicHeight(
                          child: Row(
                            spacing: Spacing.xMedium,
                            children: [
                              Expanded(
                                child: SizedBox.expand(
                                  child: ElevatedButton(
                                    onPressed: state.selectedMonth == DateTime.now().month
                                        ? null
                                        : () {
                                            final payslipsBloc = context.read<ManagePayslipsBloc>();
                                            context.push(
                                              '${context.currentPath}/process-payroll',
                                              extra: ProcessPayrollArgs(
                                                year: payslipsBloc.state.selectedYear,
                                                month: payslipsBloc.state.selectedMonth,
                                                assigneeUserType: payslipsBloc.assigneeUserType,
                                              ),
                                            );
                                          },
                                    style: ElevatedButtonPrimaryStyle(context),
                                    child: Text(localizations.processPayroll, textAlign: TextAlign.center),
                                  ),
                                ),
                              ),
                              Expanded(
                                child: SizedBox.expand(
                                  child: ElevatedButton(
                                    onPressed: () {
                                      final payslipsBloc = context.read<ManagePayslipsBloc>();
                                      context.push(
                                        '${context.currentPath}/review-all-employees',
                                        extra: MonthlySalaryArgs(
                                          year: payslipsBloc.state.selectedYear,
                                          month: payslipsBloc.state.selectedMonth,
                                          assigneeUserType: payslipsBloc.assigneeUserType,
                                        ),
                                      );
                                    },
                                    style: ElevatedButtonPrimaryStyle(context),
                                    child: Text(
                                      isSiteSupervisorPayroll
                                          ? localizations.reviewAllSiteSupervisors
                                          : localizations.reviewAllEmployees,
                                      textAlign: TextAlign.center,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Gap(Spacing.medium),
                        Builder(
                          builder: (context) {
                            final payrollMonth = state.monthlyStatus?.firstWhereOrNull(
                              (element) => element.month == state.selectedMonth && element.year == state.selectedYear,
                            );
                            final isUpcoming = payrollMonth?.status == 'UPCOMING';
                            final bonusDisabled =
                                payrollMonth?.status == 'CURRENT' ||
                                payrollMonth?.status == 'UPCOMING' ||
                                (payrollMonth?.status == null && state.selectedMonth == DateTime.now().month);
                            final disabledColor = AppColors.greyColor;
                            final enabledText = context.colorScheme.onSurface;

                            return Column(
                              children: [
                                IntrinsicHeight(
                                  child: Row(
                                    spacing: Spacing.small,
                                    children: [
                                      DashboardButton(
                                        icon: SvgIcons.icnInfo,
                                        text: localizations.leaveSummary,
                                        backgroundColor: AppColors.dashboard1,
                                        iconColor: AppColors.blue,
                                        onTap: () {
                                          LeaveSummaryArgs? args;
                                          if (payrollMonth?.month != null && payrollMonth?.year != null) {
                                            final start = DateTime(payrollMonth!.year!, payrollMonth.month!, 1);
                                            final end = DateTime(payrollMonth.year!, payrollMonth.month! + 1, 0);
                                            final formatter = DateFormat('yyyy-MM-dd', 'en');
                                            args = LeaveSummaryArgs(
                                              startDate: formatter.format(start),
                                              endDate: formatter.format(end),
                                              assigneeUserType: context.read<ManagePayslipsBloc>().assigneeUserType,
                                            );
                                          }
                                          context.push('${context.currentPath}/leave-summary', extra: args);
                                        },
                                      ),
                                      DashboardButton(
                                        icon: SvgIcons.icnBank,
                                        text: localizations.bankDetailsNextLineTitle,
                                        backgroundColor: AppColors.dashboard2,
                                        iconColor: isUpcoming ? disabledColor : AppColors.green,
                                        textColor: isUpcoming ? disabledColor : enabledText,
                                        onTap: isUpcoming
                                            ? null
                                            : () => context.push(
                                                '${context.currentPath}/bank-bonus-overtime',
                                                extra: BankBonusOvertimeArgs(
                                                  id: DetailsType.bankDetails.label,
                                                  year: state.selectedYear,
                                                  month: state.selectedMonth,
                                                  assigneeUserType: context.read<ManagePayslipsBloc>().assigneeUserType,
                                                ),
                                              ),
                                      ),
                                    ],
                                  ),
                                ),
                                const Gap(Spacing.small),
                                IntrinsicHeight(
                                  child: Row(
                                    spacing: Spacing.small,
                                    children: [
                                      DashboardButton(
                                        textColor: bonusDisabled ? disabledColor : enabledText,
                                        icon: SvgIcons.icnPay,
                                        text: localizations.bonusAndPenaltyDeductions,
                                        backgroundColor: AppColors.dashboard3,
                                        iconColor: bonusDisabled ? disabledColor : AppColors.purple,
                                        onTap: bonusDisabled
                                            ? null
                                            : () {
                                                context.push(
                                                  '${context.currentPath}/bank-bonus-overtime',
                                                  extra: BankBonusOvertimeArgs(
                                                    id: DetailsType.bonusOvertimeDetails.label,
                                                    year: state.selectedYear,
                                                    month: state.selectedMonth,
                                                    assigneeUserType: context.read<ManagePayslipsBloc>().assigneeUserType,
                                                  ),
                                                );
                                              },
                                      ),
                                      DashboardButton(
                                        icon: SvgIcons.icnNote,
                                        text: localizations.penaltyList,
                                        backgroundColor: const Color(0xFFFFF5F5),
                                        iconColor: isUpcoming ? disabledColor : AppColors.redColor,
                                        textColor: isUpcoming ? disabledColor : enabledText,
                                        onTap: isUpcoming
                                            ? null
                                            : () {
                                                final month = state.selectedMonth ?? DateTime.now().month;
                                                final year = state.selectedYear ?? DateTime.now().year;
                                                context.push(
                                                  '${context.currentPath}/payroll-penalty-list',
                                                  extra: PayrollPenaltyListArgs(
                                                    month: month,
                                                    year: year,
                                                    assigneeUserType: context.read<ManagePayslipsBloc>().assigneeUserType,
                                                  ),
                                                );
                                              },
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            );
                          },
                        ),
                        const Gap(Spacing.small),
                        BlocSelector<
                          ManagePayslipsBloc,
                          ManagePayslipsState,
                          ({DashboardSummaryResponse? dashboardSummary, bool isDashboardSummaryLoading})
                        >(
                          selector: (state) => (
                            dashboardSummary: state.dashboardSummary,
                            isDashboardSummaryLoading: state.isDashboardSummaryLoading,
                          ),
                          builder: (context, state) {
                            final dashboardSummary = state.dashboardSummary;
                            final isDashboardSummaryLoading = state.isDashboardSummaryLoading;
                            return CommonCard(
                              padding: PaddingValue.large,
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.start,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(localizations.employeePayables, style: context.textTheme.titleMedium),
                                  const Gap(Spacing.small),
                                  LayoutBuilder(
                                    builder: (context, constraints) {
                                      final itemWidth = (constraints.maxWidth - (Spacing.medium * 2)) / 3;
                                      return Wrap(
                                        spacing: Spacing.medium,
                                        runSpacing: Spacing.small,
                                        children: [
                                          SizedBox(
                                            width: itemWidth,
                                            child: WageColumn(
                                              label: localizations.totalEmployees,
                                              value: (dashboardSummary?.totalGuards ?? '').toString(),
                                              textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                              isLoading: isDashboardSummaryLoading,
                                            ),
                                          ),
                                          SizedBox(
                                            width: itemWidth,
                                            child: WageColumn(
                                              label: localizations.employeeTonbePaid,
                                              value: (dashboardSummary?.guardToBePaid ?? '').toString(),
                                              textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                              isLoading: isDashboardSummaryLoading,
                                            ),
                                          ),
                                          SizedBox(
                                            width: itemWidth,
                                            child: WageColumn(
                                              label: localizations.bankTransfer,
                                              value: 'KWD ${dashboardSummary?.totalBankTransfer.toRound}',
                                              textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                              isLoading: isDashboardSummaryLoading,
                                            ),
                                          ),
                                        ],
                                      );
                                    },
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Future<int?> _showYearBottomSheet({required BuildContext context, required int selectedYear}) async {
    final localization = context.localizations;
    final years = getAvailableYears(joinDate);

    return showModalBottomSheet<int>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      isScrollControlled: true,
      builder: (context) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Gap(Spacing.medium),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(localization.selectYear, style: context.textTheme.titleMedium),
                    IconButton(
                      icon: Icon(Icons.close, color: context.colorScheme.onSurface),
                      onPressed: () => context.pop(null),
                    ),
                  ],
                ),
              ),
              const Gap(Spacing.small),
              ...years.map((year) {
                return InkWell(
                  onTap: () => context.pop(year),
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(vertical: Spacing.medium, horizontal: Spacing.large),
                    color: year == selectedYear ? context.colorScheme.primary.applyOpacity(0.08) : Colors.transparent,
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            year.toString(),
                            style: context.textTheme.bodyLarge?.copyWith(
                              fontWeight: year == selectedYear ? FontWeight.bold : FontWeight.normal,
                            ),
                          ),
                        ),
                        if (year == selectedYear) Icon(Icons.check_circle, color: context.colorScheme.primary),
                      ],
                    ),
                  ),
                );
              }),
              const Gap(Spacing.large),
            ],
          ),
        );
      },
    );
  }

  List<int> getAvailableYears(DateTime? joinDate) {
    if (joinDate == null) return [];
    final currentYear = DateTime.now().year;
    return [for (int y = currentYear; y >= joinDate.year; y--) y];
  }
}
