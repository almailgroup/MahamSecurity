import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/logic/leave_summary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/logic/leave_summary_state.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../../../../../core/core.dart';

base class LeaveSummaryBloc extends PaginationListBloc<LeaveResponseData> {
  LeaveSummaryBloc(
    super.initialState, {
    required this.leaveRepository,
    required this.loadingHandler,
    required this.args,
  }) {
    on<SearchLeaveSummary>(_onSearch);
    on<DebouncedSearchLeaveSummary>(_performSearch);
    on<ApplyLeaveSummaryStatusFilter>(_onApplyStatus);
    on<ClearLeaveSummaryStatusFilter>(_onClearStatus);
    on<ApprovePayrollLeave>(_approveLeave);
    on<RejectPayrollLeave>(_rejectLeave);
    on<BulkDecidePayrollLeaves>(_bulkDecide);
  }

  final LeaveRepository leaveRepository;
  final LoadingHandler loadingHandler;
  final LeaveSummaryArgs? args;
  Timer? _debounce;
  String? search;
  LeaveRequestStatus selectStatus = LeaveRequestStatus.all;

  bool get isStatusFilterApplied => selectStatus != LeaveRequestStatus.all;

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  @override
  Future<List<LeaveResponseData>> fetchListData(int page) {
    return leaveRepository.getLeaveList(
      page: page,
      search: (search == null || search!.isEmpty) ? null : search,
      startDate: args?.startDate,
      endDate: args?.endDate,
      status: isStatusFilterApplied ? selectStatus.value : null,
      assigneeUserType: args?.assigneeUserType,
    );
  }

  void _onSearch(SearchLeaveSummary event, Emitter<PaginationListState<LeaveResponseData>> emit) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchLeaveSummary());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchLeaveSummary event,
    Emitter<PaginationListState<LeaveResponseData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await fetchListData(1);
      emit(
        LeaveSummaryState(
          startDate: args?.startDate,
          endDate: args?.endDate,
          data: result,
          reachAtEnd: result.length < pageSize,
          loading: false,
        ),
      );
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  void _onApplyStatus(
    ApplyLeaveSummaryStatusFilter event,
    Emitter<PaginationListState<LeaveResponseData>> emit,
  ) {
    selectStatus = LeaveRequestStatus.values.firstWhereOrNull(
          (element) => element.getLocalizedValue().toLowerCase().capitalize == event.status,
        ) ??
        LeaveRequestStatus.all;
    add(const DebouncedSearchLeaveSummary());
  }

  void _onClearStatus(
    ClearLeaveSummaryStatusFilter event,
    Emitter<PaginationListState<LeaveResponseData>> emit,
  ) {
    selectStatus = LeaveRequestStatus.all;
    add(const DebouncedSearchLeaveSummary());
  }

  Future<void> _approveLeave(ApprovePayrollLeave event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    final result = await processRequest(
      () => leaveRepository.approveLeave(leaveId: event.id),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result == true) {
      _applyDecision(emit, event.id, LeaveRequestStatus.approved);
    }
  }

  Future<void> _rejectLeave(RejectPayrollLeave event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    final result = await processRequest(
      () => leaveRepository.rejectLeave(leaveId: event.id, rejectionReason: event.reason),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result == true) {
      _applyDecision(emit, event.id, LeaveRequestStatus.rejected, reason: event.reason);
    }
  }

  Future<void> _bulkDecide(BulkDecidePayrollLeaves event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    if (event.leaves.isEmpty) return;
    final result = await processRequest(
      () => leaveRepository.bulkUpdateLeaveStatus(event.leaves),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result != true) return;

    final list = List<LeaveResponseData>.from(state.data);
    for (final leave in event.leaves) {
      final index = list.indexWhere((element) => element.id == leave.leaveId);
      if (index == -1) continue;
      final approved = leave.status == LeaveRequestStatus.approved.value;
      final current = list[index];
      list[index] = approved
          ? current.copyWith(status: LeaveRequestStatus.approved, companyStatus: LeaveRequestStatus.approved)
          : current.copyWith(
              status: LeaveRequestStatus.rejected,
              companyStatus: LeaveRequestStatus.rejected,
              rejectionReason: leave.rejectionReason,
              companyRejectionReason: leave.rejectionReason,
            );
    }

    final currentState = state;
    final stamp = currentState is LeaveSummaryState ? currentState.decisionStamp : 0;
    emit(
      LeaveSummaryState(
        startDate: args?.startDate,
        endDate: args?.endDate,
        data: list,
        reachAtEnd: state.reachAtEnd,
        loading: false,
        decisionStamp: stamp + 1,
      ),
    );
  }

  void _applyDecision(
    Emitter<PaginationListState<LeaveResponseData>> emit,
    String id,
    LeaveRequestStatus status, {
    String? reason,
  }) {
    final list = List<LeaveResponseData>.from(state.data);
    final index = list.indexWhere((element) => element.id == id);
    if (index == -1) return;

    final current = list[index];
    list[index] = status == LeaveRequestStatus.rejected
        ? current.copyWith(
            status: LeaveRequestStatus.rejected,
            companyStatus: LeaveRequestStatus.rejected,
            rejectionReason: reason,
            companyRejectionReason: reason,
          )
        : current.copyWith(status: LeaveRequestStatus.approved, companyStatus: LeaveRequestStatus.approved);

    emit(
      LeaveSummaryState(
        startDate: args?.startDate,
        endDate: args?.endDate,
        data: list,
        reachAtEnd: state.reachAtEnd,
        loading: false,
      ),
    );
  }
}
