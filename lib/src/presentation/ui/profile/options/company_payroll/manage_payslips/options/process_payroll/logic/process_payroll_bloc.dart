import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/widgets/widgets.dart';

base class ProcessPayrollBloc extends BaseBloc<ProcessPayrollEvent, ProcessPayrollState> {
  ProcessPayrollBloc(
    ProcessPayrollState processPayrollState, {
    this.args,
    required this.userRepository,
    required this.loadingHandler,
  }) : super(const ProcessPayrollState()) {
    on<TogglePayrollItemSelection>(_togglePayrollItemSelection);
    on<RefreshPage>(onRefresh);
    on<LoadMore>(scrollToEnd);
    on<FetchData>(fetchListData);
    on<ReleasePayslips>(_releasePayslips);
    on<SendPayslipsByEmail>(_sendPayslipsByEmail);
    on<ToggleSelectAllPayrollItems>(_toggleSelectAllItems);
  }

  final UserRepository userRepository;
  final LoadingHandler loadingHandler;
  final ProcessPayrollArgs? args;

  Future<void> fetchListData(FetchData event, Emitter<ProcessPayrollState> emit) async {
    emit(state.copyWith(isLoading: true));

    final result = await processRequest(
      () async => await userRepository.getBulkMonthlyPayroll(
        page: (state.data.length ~/ 10) + 1,
        month: args?.month ?? DateTime.now().month,
        year: args?.year ?? DateTime.now().year,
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
      ),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result == true) {
      add(const RefreshPage());
      emit(state.copyWith(selectedIds: {}));
    }
  }

  Future<void> _sendPayslipsByEmail(SendPayslipsByEmail event, Emitter<ProcessPayrollState> emit) async {
    final result = await processRequest(
      () => userRepository.sendPayslipByEmail(
        guardIds: event.guardIds,
        year: args?.year ?? DateTime.now().year,
        month: args?.month ?? DateTime.now().month,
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
}
