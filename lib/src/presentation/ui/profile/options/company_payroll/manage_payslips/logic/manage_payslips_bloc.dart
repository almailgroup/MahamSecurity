import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/logic/manage_payslips_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/logic/manage_payslips_state.dart';

base class ManagePayslipsBloc extends BaseBloc<ManagePayslipsEvent, ManagePayslipsState> {
  ManagePayslipsBloc({
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
    this.assigneeUserType,
  }) : _userRepository = userRepository,
       super(ManagePayslipsState(selectedMonth: DateTime.now().month, selectedYear: DateTime.now().year)) {
    on<GetMonthlyStatusData>(_onGetMonthlyStatusData);
    on<GetDashboardSummary>(_onGetDashboardSummary);
    on<SelectMonth>(_onSelectMonth);
    on<SelectYear>(_onSelectYear);
    on<RefreshPage>(_refreshPage);
  }
  final UserRepository _userRepository;
  final int? assigneeUserType;
  FutureOr<void> _refreshPage(RefreshPage event, Emitter<ManagePayslipsState> emit) {
    add(GetMonthlyStatusData());
    add(GetDashboardSummary());
  }

  FutureOr<void> _onGetMonthlyStatusData(GetMonthlyStatusData event, Emitter<ManagePayslipsState> emit) async {
    emit(state.copyWith(isMonthlyStatusLoading: true));
    final result = await processRequest(
      () => _userRepository.getMonthlyStatus(
        year: event.year ?? DateTime.now().year,
        assigneeUserType: assigneeUserType,
      ),
      loadingHandler: (value) => emit(state.copyWith(loading: value)),
      errorHandler: (error, stackTrace) => emit(state.copyWith(isMonthlyStatusLoading: false, error: error)),
    );
    if (result != null) {
      emit(state.copyWith(monthlyStatus: result, isMonthlyStatusLoading: false));
    }
  }

  FutureOr<void> _onGetDashboardSummary(GetDashboardSummary event, Emitter<ManagePayslipsState> emit) async {
    emit(state.copyWith(isDashboardSummaryLoading: true));
    final result = await processRequest(
      () => _userRepository.getDashboardSummary(
        month: event.month ?? DateTime.now().month,
        year: event.year ?? DateTime.now().year,
        assigneeUserType: assigneeUserType,
      ),
      loadingHandler: (value) => emit(state.copyWith(loading: value)),
      errorHandler: (error, stackTrace) => emit(state.copyWith(isDashboardSummaryLoading: false, error: error)),
    );
    if (result != null) {
      emit(state.copyWith(dashboardSummary: result, isDashboardSummaryLoading: false));
    }
  }

  FutureOr<void> _onSelectMonth(SelectMonth event, Emitter<ManagePayslipsState> emit) async {
    emit(state.copyWith(selectedMonth: event.month, selectedYear: event.year));
    add(GetDashboardSummary(month: event.month, year: event.year));
  }

  FutureOr<void> _onSelectYear(SelectYear event, Emitter<ManagePayslipsState> emit) {
    final now = DateTime.now();
    final selectedYear = event.year;
    final isCurrentYear = selectedYear == now.year;
    final selectedMonth = isCurrentYear ? now.month : 1;
    emit(
      state.copyWith(
        selectedYear: selectedYear,
        selectedMonth: selectedMonth,
        isMonthlyStatusLoading: true,
        isDashboardSummaryLoading: true,
        loading: true,
      ),
    );
    add(GetMonthlyStatusData(year: selectedYear));
    add(GetDashboardSummary(month: selectedMonth, year: selectedYear));
  }
}
