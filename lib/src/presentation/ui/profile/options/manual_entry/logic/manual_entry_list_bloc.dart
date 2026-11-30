import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_helpers.dart';

base class ManualEntryListBloc extends PaginationListBloc<AttendanceApprovalModel> {
  ManualEntryListBloc(
    super.initialState, {
    super.pageSize,
    required AttendanceApprovalRepository repository,
    required this.loadingHandler,
    this.hasPenalty,
  }) : _repository = repository {
    on<SearchManualEntryList>(_onSearch);
    on<DebouncedSearchManualEntryList>(_performSearch);
    on<ApplyManualEntryFilter>(_onApplyFilter);
    on<ClearManualEntryFilters>(_onClearFilters);
    on<RemoveManualEntryItem>(_onRemoveItem);
    on<UpdateManualEntryItem>(_onUpdateItem);
  }

  final AttendanceApprovalRepository _repository;
  final LoadingHandler loadingHandler;
  final bool? hasPenalty;

  AttendanceApprovalRepository get repository => _repository;

  Timer? _debounce;
  String? search;
  int? statusFilter;
  String? fromDateFilter;
  String? toDateFilter;
  int? assigneeUserType;
  bool filtersLocked = false;

  /// Payroll review loads pending and applied rows, then keeps pending requests
  /// and applied rows that are still the day's final action.
  bool payrollReview = false;

  static const _payrollReviewLimit = 500;

  bool get isFilterApplied =>
      statusFilter != null ||
      fromDateFilter != null ||
      toDateFilter != null;

  @override
  Future<List<AttendanceApprovalModel>> fetchListData(int page) async {
    if (payrollReview) {
      if (page > 1) return [];
      final rows = await _repository.getManualEntryList(
        page: 1,
        limit: _payrollReviewLimit,
        statuses: '1,2',
        search: search,
        fromDate: fromDateFilter,
        toDate: toDateFilter,
        hasPenalty: true,
        assigneeUserType: assigneeUserType,
      );
      return rows.where(ManualEntryStatusHelper.isPayrollReviewRow).toList();
    }

    return _repository.getManualEntryList(
      page: page,
      limit: pageSize,
      status: statusFilter,
      search: search,
      fromDate: fromDateFilter,
      toDate: toDateFilter,
      hasPenalty: hasPenalty,
      assigneeUserType: assigneeUserType,
    );
  }

  void applyAssigneeUserType(int? value) {
    if (assigneeUserType == value) return;
    assigneeUserType = value;
    add(const RefreshPaginationList());
  }

  FutureOr<void> _onSearch(
    SearchManualEntryList event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    final searchQuery = event.query.trim();
    search = searchQuery.isEmpty ? null : searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchManualEntryList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchManualEntryList event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(PaginationListState.error(error: e));
    }
  }

  FutureOr<void> _onApplyFilter(
    ApplyManualEntryFilter event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    if (filtersLocked) return null;
    statusFilter = event.status;
    fromDateFilter = event.fromDate?.isEmpty ?? true ? null : event.fromDate;
    toDateFilter = event.toDate?.isEmpty ?? true ? null : event.toDate;
    add(const DebouncedSearchManualEntryList());
  }

  FutureOr<void> _onClearFilters(
    ClearManualEntryFilters event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    if (filtersLocked) return null;
    statusFilter = null;
    fromDateFilter = null;
    toDateFilter = null;
    add(const DebouncedSearchManualEntryList());
  }

  void _onRemoveItem(
    RemoveManualEntryItem event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    final list = List<AttendanceApprovalModel>.from(state.data)
      ..removeWhere((element) => element.id == event.approvalRequestId);
    emit(state.copyWith(data: list));
  }

  void _onUpdateItem(
    UpdateManualEntryItem event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    final list = List<AttendanceApprovalModel>.from(state.data);
    final index = list.indexWhere((element) => element.id == event.item.id);
    if (index != -1) {
      list[index] = event.item;
      emit(state.copyWith(data: list));
    }
  }

  Future<bool> approveItem({
    required String requestId,
    int? appliedActionType,
    String? appliedCheckInTime,
    String? appliedCheckOutTime,
    num? appliedPenaltyAmount,
  }) async {
    try {
      await processRequest(
        () => _repository.approveManualEntry(
          requestId: requestId,
          appliedActionType: appliedActionType,
          appliedCheckInTime: appliedCheckInTime,
          appliedCheckOutTime: appliedCheckOutTime,
          appliedPenaltyAmount: appliedPenaltyAmount,
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (payrollReview) {
        add(const RefreshPaginationList(showLoader: false));
      } else if (statusFilter == 1) {
        add(RemoveManualEntryItem(requestId));
      } else {
        final index = state.data.indexWhere((element) => element.id == requestId);
        if (index != -1) {
          final item = state.data[index];
          add(
            UpdateManualEntryItem(
              item.copyWith(
                companyStatus: 2,
                effectiveStatus: 2,
                appliedActionType: appliedActionType,
                appliedCheckInTime: appliedCheckInTime,
                appliedCheckOutTime: appliedCheckOutTime,
                appliedPenaltyAmount: appliedPenaltyAmount,
              ),
            ),
          );
        }
      }
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> rejectItem({
    required String requestId,
    required String rejectionReason,
  }) async {
    try {
      await processRequest(
        () => _repository.rejectManualEntry(
          requestId: requestId,
          rejectionReason: rejectionReason,
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (payrollReview) {
        add(const RefreshPaginationList(showLoader: false));
      } else if (statusFilter == 1) {
        add(RemoveManualEntryItem(requestId));
      } else {
        final index = state.data.indexWhere((element) => element.id == requestId);
        if (index != -1) {
          final item = state.data[index];
          add(
            UpdateManualEntryItem(
              item.copyWith(
                companyStatus: 3,
                effectiveStatus: 3,
                rejectionReason: rejectionReason,
              ),
            ),
          );
        }
      }
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> cancelItem({required String requestId}) async {
    try {
      await processRequest(
        () => _repository.cancelManualEntry(requestId: requestId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (payrollReview) {
        add(RemoveManualEntryItem(requestId));
      } else {
        final index = state.data.indexWhere((element) => element.id == requestId);
        if (index != -1) {
          final item = state.data[index];
          add(
            UpdateManualEntryItem(
              item.copyWith(
                status: 5,
                companyStatus: 5,
                effectiveStatus: 5,
              ),
            ),
          );
        }
      }
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> revokePenalty({
    required String requestId,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    try {
      await processRequest(
        () => _repository.revokeManualEntryPenalty(
          requestId: requestId,
          revokeReason: revokeReason,
          attendanceAction: attendanceAction,
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (payrollReview || (statusFilter != null && statusFilter != 6)) {
        add(RemoveManualEntryItem(requestId));
      } else {
        final index = state.data.indexWhere((element) => element.id == requestId);
        if (index != -1) {
          add(
            UpdateManualEntryItem(
              state.data[index].copyWith(
                status: 6,
                revokeReason: revokeReason,
                isDayFinalAttendanceAction: false,
              ),
            ),
          );
        }
      }
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }
}
