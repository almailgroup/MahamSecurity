import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/incomplete_task_penalty_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/constants.dart';

base class ProcessPayrollBloc extends BaseBloc<ProcessPayrollEvent, ProcessPayrollState> {
  ProcessPayrollBloc(
    ProcessPayrollState processPayrollState, {
    this.args,
    required this.userRepository,
    required this.guardRepository,
    required this.loadingHandler,
  }) : super(const ProcessPayrollState()) {
    on<TogglePayrollItemSelection>(_togglePayrollItemSelection);
    on<RefreshPage>(onRefresh);
    on<LoadMore>(scrollToEnd);
    on<FetchData>(fetchListData);
    on<ReleasePayslips>(_releasePayslips);
    on<SendPayslipsByEmail>(_sendPayslipsByEmail);
    on<ToggleSelectAllPayrollItems>(_toggleSelectAllItems);
    on<LoadGuardTypes>(_onLoadGuardTypes);
    on<SearchQueryChanged>(_onSearchQueryChanged);
    on<DebouncedSearchCommit>(_onDebouncedSearchCommit);
    on<ApplyGuardTypeFilter>(_onApplyGuardTypeFilter);
    on<CalculateSalary>(_calculateSalary);
    on<ClearRecalculationWarning>(_clearRecalculationWarning);
    on<ClearReleaseConfirmAfterCalculation>(_clearReleaseConfirmAfterCalculation);
    on<ClearPartialReleaseErrors>(_clearPartialReleaseErrors);
    on<ClearMissingNetWageDialog>(_clearMissingNetWageDialog);
    on<CheckIncompleteTasksBeforeRelease>(_checkIncompleteTasksBeforeRelease);
    on<SubmitIncompleteTaskDecisions>(_submitIncompleteTaskDecisions);
    on<CloseIncompleteTasksModal>(_closeIncompleteTasksModal);
    on<ResetReleasePayslipsConfirmDialog>(_resetReleasePayslipsConfirmDialog);
  }

  final UserRepository userRepository;
  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;
  final ProcessPayrollArgs? args;

  Timer? _searchDebounce;
  String _pendingSearch = '';

  Future<void> _onLoadGuardTypes(LoadGuardTypes event, Emitter<ProcessPayrollState> emit) async {
    final result = await processRequest(
      () async => guardRepository.getGuardType(page: 1, limit: AppConstants.pageSize * 10),
      errorHandler: (error, [stackTrace]) {},
    );
    if (result != null) {
      emit(state.copyWith(guardTypes: result));
    }
  }

  void _onSearchQueryChanged(SearchQueryChanged event, Emitter<ProcessPayrollState> emit) {
    _pendingSearch = event.query;
    if (_searchDebounce?.isActive ?? false) {
      _searchDebounce!.cancel();
    }
    _searchDebounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchCommit());
    });
  }

  Future<void> _onDebouncedSearchCommit(DebouncedSearchCommit event, Emitter<ProcessPayrollState> emit) async {
    emit(state.copyWith(searchQuery: _pendingSearch, data: [], reachAtEnd: false));
    await _fetchPayrollPage(emit);
  }

  Future<void> _onApplyGuardTypeFilter(ApplyGuardTypeFilter event, Emitter<ProcessPayrollState> emit) async {
    emit(state.copyWith(selectedGuardTypeId: event.guardTypeId, data: [], reachAtEnd: false));
    await _fetchPayrollPage(emit);
  }

  Future<void> fetchListData(FetchData event, Emitter<ProcessPayrollState> emit) async {
    await _fetchPayrollPage(emit);
  }

  Future<void> _fetchPayrollPage(Emitter<ProcessPayrollState> emit) async {
    emit(state.copyWith(isLoading: true));

    final trimmedSearch = state.searchQuery.trim();
    final searchParam = trimmedSearch.isEmpty ? null : trimmedSearch;

    final result = await processRequest(
      () async => await userRepository.getBulkMonthlyPayroll(
        page: (state.data.length ~/ 10) + 1,
        month: args?.month ?? DateTime.now().month,
        year: args?.year ?? DateTime.now().year,
        guardTypeId: state.selectedGuardTypeId,
        search: searchParam,
        assigneeUserType: args?.assigneeUserType,
      ),
      errorHandler: (error, [stackTrace]) => emit(state.copyWith(error: error, isLoading: false)),
    );
    if (result != null) {
      emit(
        state.copyWith(
          data: [...state.data, ...result],
          loading: false,
          reachAtEnd: result.length < 10,
          isLoading: false,
        ),
      );
    }
  }

  void scrollToEnd(LoadMore event, Emitter<ProcessPayrollState> emit) {
    if (state.loading || state.reachAtEnd) return;
    add(const FetchData());
  }

  Future<void> onRefresh(RefreshPage event, Emitter<ProcessPayrollState> emit) async {
    if (state.loading) return;
    emit(state.copyWith(data: [], reachAtEnd: false, loading: false));
    add(const FetchData());
  }

  void _togglePayrollItemSelection(TogglePayrollItemSelection event, Emitter<ProcessPayrollState> emit) {
    final updated = Set<String>.from(state.selectedIds ?? {});
    event.isSelected ? updated.add(event.id) : updated.remove(event.id);
    emit(state.copyWith(selectedIds: updated));
  }

  Future<void> _releasePayslips(ReleasePayslips event, Emitter<ProcessPayrollState> emit) async {
    final result = await processRequest(
      () => userRepository.releaseBulkPayslips(
        guardIds: event.guardIds,
        year: args?.year ?? DateTime.now().year,
        month: args?.month ?? DateTime.now().month,
        assigneeUserType: args?.assigneeUserType,
      ),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result == null) return;

    switch (result.status) {
      case ReleaseBulkPayslipsStatus.recalculationRequired:
        emit(state.copyWith(showRecalculationWarning: true, pendingReleaseGuardIds: event.guardIds));
      case ReleaseBulkPayslipsStatus.partialFailure:
        add(const RefreshPage());
        emit(
          state.copyWith(
            showPartialReleaseErrors: true,
            partialReleaseErrors: result.errors,
            pendingReleaseGuardIds: const [],
            showReleaseConfirmAfterCalculation: false,
          ),
        );
      case ReleaseBulkPayslipsStatus.success:
        add(const RefreshPage());
        emit(
          state.copyWith(selectedIds: {}, pendingReleaseGuardIds: const [], showReleaseConfirmAfterCalculation: false),
        );
    }
  }

  Future<void> _checkIncompleteTasksBeforeRelease(
    CheckIncompleteTasksBeforeRelease event,
    Emitter<ProcessPayrollState> emit,
  ) async {
    final result = await processRequest(
      () => userRepository.getIncompleteTaskPenalties(
        month: args?.month ?? DateTime.now().month,
        year: args?.year ?? DateTime.now().year,
        guardIds: event.guardIds,
      ),
      loadingHandler: loadingHandler.handleLoading,
    );

    if (result != null) {
      if (result.isNotEmpty) {
        emit(
          state.copyWith(
            showIncompleteTasksModal: true,
            incompleteTasks: result,
            pendingReleaseGuardIds: event.guardIds,
          ),
        );
      } else {
        emit(state.copyWith(showReleasePayslipsConfirmDialog: true, pendingReleaseGuardIds: event.guardIds));
      }
    }
  }

  Future<void> _submitIncompleteTaskDecisions(
    SubmitIncompleteTaskDecisions event,
    Emitter<ProcessPayrollState> emit,
  ) async {
    emit(state.copyWith(isSubmittingDecisions: true));

    final payload = IncompleteTaskPenaltyDecisionPayload(
      month: args?.month ?? DateTime.now().month,
      year: args?.year ?? DateTime.now().year,
      decisions: event.decisions,
    );

    final result = await processRequest(() => userRepository.decideIncompleteTaskPenalties(payload));

    emit(state.copyWith(isSubmittingDecisions: false));

    if (result == true) {
      final guardIds = state.pendingReleaseGuardIds;
      emit(
        state.copyWith(
          showIncompleteTasksModal: false,
          incompleteTasks: const [],
          // Keep pendingReleaseGuardIds so the dialog can use it when releasing
        ),
      );

      if (guardIds.isNotEmpty) {
        emit(state.copyWith(showReleasePayslipsConfirmDialog: true));
      }
    }
  }

  void _closeIncompleteTasksModal(CloseIncompleteTasksModal event, Emitter<ProcessPayrollState> emit) {
    emit(state.copyWith(showIncompleteTasksModal: false, incompleteTasks: const [], pendingReleaseGuardIds: const []));
  }

  void _resetReleasePayslipsConfirmDialog(ResetReleasePayslipsConfirmDialog event, Emitter<ProcessPayrollState> emit) {
    emit(state.copyWith(showReleasePayslipsConfirmDialog: false));
  }

  Future<void> _calculateSalary(CalculateSalary event, Emitter<ProcessPayrollState> emit) async {
    emit(state.copyWith(isCalculatingSalary: true, salaryCalculationSucceeded: false));

    final result = await processRequest(
      () => userRepository.updateSalary(
        month: args?.month ?? DateTime.now().month,
        year: args?.year ?? DateTime.now().year,
        assigneeUserType: args?.assigneeUserType,
      ),
    );

    emit(state.copyWith(isCalculatingSalary: false));

    if (result == null) return;

    add(const RefreshPage());
    if (result.isNotEmpty) {
      emit(
        state.copyWith(
          missingNetWageNames: result,
          showMissingNetWageDialog: true,
          showReleaseConfirmAfterCalculation: false,
        ),
      );
      return;
    }

    emit(state.copyWith(salaryCalculationSucceeded: true, showReleaseConfirmAfterCalculation: true));
  }

  void _clearRecalculationWarning(ClearRecalculationWarning event, Emitter<ProcessPayrollState> emit) {
    emit(
      state.copyWith(showRecalculationWarning: false, isCalculatingSalary: false, salaryCalculationSucceeded: false),
    );
  }

  void _clearReleaseConfirmAfterCalculation(
    ClearReleaseConfirmAfterCalculation event,
    Emitter<ProcessPayrollState> emit,
  ) {
    emit(state.copyWith(showReleaseConfirmAfterCalculation: false, pendingReleaseGuardIds: const []));
  }

  void _clearPartialReleaseErrors(ClearPartialReleaseErrors event, Emitter<ProcessPayrollState> emit) {
    emit(state.copyWith(showPartialReleaseErrors: false, partialReleaseErrors: const []));
  }

  void _clearMissingNetWageDialog(ClearMissingNetWageDialog event, Emitter<ProcessPayrollState> emit) {
    emit(
      state.copyWith(
        showMissingNetWageDialog: false,
        missingNetWageNames: const [],
        showReleaseConfirmAfterCalculation: false,
        pendingReleaseGuardIds: const [],
      ),
    );
  }

  Future<void> _sendPayslipsByEmail(SendPayslipsByEmail event, Emitter<ProcessPayrollState> emit) async {
    final result = await processRequest(
      () => userRepository.sendPayslipByEmail(
        guardIds: event.guardIds,
        year: args?.year ?? DateTime.now().year,
        month: args?.month ?? DateTime.now().month,
        assigneeUserType: args?.assigneeUserType,
      ),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result == true) {
      add(const RefreshPage());
      emit(state.copyWith(selectedIds: {}));
    }
  }

  void _toggleSelectAllItems(ToggleSelectAllPayrollItems event, Emitter<ProcessPayrollState> emit) {
    final updated = Set<String>.from(state.selectedIds ?? {});

    if (event.select) {
      updated.addAll(event.ids);
    } else {
      updated.removeAll(event.ids);
    }

    emit(state.copyWith(selectedIds: updated));
  }

  @override
  Future<void> close() {
    _searchDebounce?.cancel();
    return super.close();
  }
}
