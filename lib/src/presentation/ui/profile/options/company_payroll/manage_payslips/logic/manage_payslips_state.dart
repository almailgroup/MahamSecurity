import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/data/services/network/response/manage_payslips_response.dart';

final class ManagePayslipsState extends ListState<MonthlyStatusResponse> {
  const ManagePayslipsState({
    this.selectedYear,
    this.selectedMonth,
    this.monthlyStatus,
    this.isDashboardSummaryLoading = true,
    this.isMonthlyStatusLoading = true,
    this.dashboardSummary,
    super.data,
    super.error,
    super.loading,
  });

  final int? selectedYear;
  final int? selectedMonth;
  final List<MonthlyStatusResponse>? monthlyStatus;
  final DashboardSummaryResponse? dashboardSummary;
  final bool isMonthlyStatusLoading;
  final bool isDashboardSummaryLoading;

  @override
  List<Object?> get props => [
    ...super.props,
    selectedYear,
    selectedMonth,
    isMonthlyStatusLoading,
    isDashboardSummaryLoading,
    dashboardSummary,
    monthlyStatus,
  ];

  @override
  ManagePayslipsState copyWith({
    int? selectedYear,
    int? selectedMonth,
    List<MonthlyStatusResponse>? monthlyStatus,
    DashboardSummaryResponse? dashboardSummary,
    bool? isDashboardSummaryLoading,
    bool? isMonthlyStatusLoading,
    List<MonthlyStatusResponse>? data,
    Object? error,
    bool? loading,
  }) {
    return ManagePayslipsState(
      selectedYear: selectedYear ?? this.selectedYear,
      selectedMonth: selectedMonth ?? this.selectedMonth,
      monthlyStatus: monthlyStatus ?? this.monthlyStatus,
      dashboardSummary: dashboardSummary ?? this.dashboardSummary,
      isMonthlyStatusLoading: isMonthlyStatusLoading ?? this.isMonthlyStatusLoading,
      isDashboardSummaryLoading: isDashboardSummaryLoading ?? this.isDashboardSummaryLoading,
      data: data ?? this.data,
      error: error ?? this.error,
      loading: loading ?? this.loading,
    );
  }
}
