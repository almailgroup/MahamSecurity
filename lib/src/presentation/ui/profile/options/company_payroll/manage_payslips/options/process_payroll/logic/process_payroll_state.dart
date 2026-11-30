import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/incomplete_task_penalty_model.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';

base class ProcessPayrollState extends ListState<MonthlyPayrollSummaryData> {
  const ProcessPayrollState({
    super.data,
    super.error,
    super.loading,
    this.reachAtEnd = false,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
    this.selectedIds,
    this.isLoading = true,
    this.guardTypes = const [],
    this.selectedGuardTypeId,
    this.searchQuery = '',
    this.showRecalculationWarning = false,
    this.isCalculatingSalary = false,
    this.salaryCalculationSucceeded = false,
    this.pendingReleaseGuardIds = const [],
    this.showReleaseConfirmAfterCalculation = false,
    this.showReleasePayslipsConfirmDialog = false,
    this.showPartialReleaseErrors = false,
    this.partialReleaseErrors = const [],
    this.showMissingNetWageDialog = false,
    this.missingNetWageNames = const [],
    this.incompleteTasks = const [],
    this.showIncompleteTasksModal = false,
    this.isSubmittingDecisions = false,
  });

  final int currentIndex;
  final ProgressStatus<bool> status;
  final Set<String>? selectedIds;
  final bool reachAtEnd;
  final bool isLoading;
  final List<GuardType> guardTypes;
  final String? selectedGuardTypeId;
  final String searchQuery;
  final bool showRecalculationWarning;
  final bool isCalculatingSalary;
  final bool salaryCalculationSucceeded;
  final List<String> pendingReleaseGuardIds;
  final bool showReleaseConfirmAfterCalculation;
  final bool showReleasePayslipsConfirmDialog;
  final bool showPartialReleaseErrors;
  final List<BulkPayslipReleaseError> partialReleaseErrors;
  final bool showMissingNetWageDialog;
  final List<String> missingNetWageNames;
  final List<IncompleteTaskPenaltyModel> incompleteTasks;
  final bool showIncompleteTasksModal;
  final bool isSubmittingDecisions;

  @override
  List<Object?> get props =>
      super.props
        ..add([
          currentIndex,
          status,
          selectedIds,
          reachAtEnd,
          isLoading,
          guardTypes,
          selectedGuardTypeId,
          searchQuery,
          showRecalculationWarning,
          isCalculatingSalary,
          salaryCalculationSucceeded,
          pendingReleaseGuardIds,
          showReleaseConfirmAfterCalculation,
          showReleasePayslipsConfirmDialog,
          showPartialReleaseErrors,
          partialReleaseErrors,
          showMissingNetWageDialog,
          missingNetWageNames,
          incompleteTasks,
          showIncompleteTasksModal,
          isSubmittingDecisions,
        ]);

  @override
  ProcessPayrollState copyWith({
    bool? loading,
    List<MonthlyPayrollSummaryData>? data,
    bool? reachAtEnd,
    bool? isLoading,
    Object? error,
    final Set<String>? selectedIds,
    int? currentIndex,
    ProgressStatus<bool>? status,
    List<GuardType>? guardTypes,
    String? selectedGuardTypeId,
    String? searchQuery,
    bool? showRecalculationWarning,
    bool? isCalculatingSalary,
    bool? salaryCalculationSucceeded,
    List<String>? pendingReleaseGuardIds,
    bool? showReleaseConfirmAfterCalculation,
    bool? showReleasePayslipsConfirmDialog,
    bool? showPartialReleaseErrors,
    List<BulkPayslipReleaseError>? partialReleaseErrors,
    bool? showMissingNetWageDialog,
    List<String>? missingNetWageNames,
    List<IncompleteTaskPenaltyModel>? incompleteTasks,
    bool? showIncompleteTasksModal,
    bool? isSubmittingDecisions,
  }) {
    return ProcessPayrollState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      selectedIds: selectedIds ?? this.selectedIds,
      isLoading: isLoading ?? this.isLoading,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
      guardTypes: guardTypes ?? this.guardTypes,
      selectedGuardTypeId: selectedGuardTypeId ?? this.selectedGuardTypeId,
      searchQuery: searchQuery ?? this.searchQuery,
      showRecalculationWarning: showRecalculationWarning ?? this.showRecalculationWarning,
      isCalculatingSalary: isCalculatingSalary ?? this.isCalculatingSalary,
      salaryCalculationSucceeded: salaryCalculationSucceeded ?? this.salaryCalculationSucceeded,
      pendingReleaseGuardIds: pendingReleaseGuardIds ?? this.pendingReleaseGuardIds,
      showReleaseConfirmAfterCalculation:
          showReleaseConfirmAfterCalculation ?? this.showReleaseConfirmAfterCalculation,
      showReleasePayslipsConfirmDialog: showReleasePayslipsConfirmDialog ?? this.showReleasePayslipsConfirmDialog,
      showPartialReleaseErrors: showPartialReleaseErrors ?? this.showPartialReleaseErrors,
      partialReleaseErrors: partialReleaseErrors ?? this.partialReleaseErrors,
      showMissingNetWageDialog: showMissingNetWageDialog ?? this.showMissingNetWageDialog,
      missingNetWageNames: missingNetWageNames ?? this.missingNetWageNames,
      incompleteTasks: incompleteTasks ?? this.incompleteTasks,
      showIncompleteTasksModal: showIncompleteTasksModal ?? this.showIncompleteTasksModal,
      isSubmittingDecisions: isSubmittingDecisions ?? this.isSubmittingDecisions,
    );
  }
}
