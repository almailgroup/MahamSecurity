import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

base class AttendanceApprovalListBloc extends PaginationListBloc<AttendanceApprovalModel> {
  AttendanceApprovalListBloc(
    super.initialState, {
    super.pageSize,
    required AttendanceApprovalRepository repository,
    required this.loadingHandler,
    this.hasPenalty,
  }) : _repository = repository {
    on<SearchAttendanceApprovalList>(_onSearch);
    on<DebouncedSearchAttendanceApprovalList>(_performSearch);
    on<ApplyAttendanceApprovalFilter>(_onApplyFilter);
    on<ClearAttendanceApprovalFilters>(_onClearFilters);
    on<RemoveAttendanceApprovalItem>(_onRemoveItem);
    on<UpdateAttendanceApprovalItem>(_onUpdateItem);
  }

  final AttendanceApprovalRepository _repository;
  final LoadingHandler loadingHandler;
  final bool? hasPenalty;

  AttendanceApprovalRepository get repository => _repository;

  Timer? _debounce;
  String? search;
  int? typeFilter;
  int? statusFilter;
  int? siteStatusFilter;
  int? companyStatusFilter;
  String? fromDateFilter;
  String? toDateFilter;
  int? assigneeUserType;
  bool filtersLocked = false;

  /// Payroll review loads pending and rejected company rows, then keeps only
  /// pending requests and rejected rows that are still the day's final action.
  bool payrollReview = false;

  static const _payrollReviewLimit = 500;

  bool get isFilterApplied =>
      typeFilter != null ||
      statusFilter != null ||
      siteStatusFilter != null ||
      companyStatusFilter != null ||
      fromDateFilter != null ||
      toDateFilter != null;

  @override
  Future<List<AttendanceApprovalModel>> fetchListData(int page) async {
    if (payrollReview) {
      if (page > 1) return [];
      final rows = await _repository.getApprovalList(
        page: 1,
        limit: _payrollReviewLimit,
        type: typeFilter,
        statuses: '${AttendanceApprovalStatus.pending.value},${AttendanceApprovalStatus.rejected.value}',
        search: search,
        fromDate: fromDateFilter,
        toDate: toDateFilter,
        assigneeUserType: assigneeUserType,
      );
      return rows.where(AttendanceApprovalActionsHelper.isPayrollAttendanceReviewRow).toList();
    }

    return _repository.getApprovalList(
      page: page,
      limit: pageSize,
      type: typeFilter,
      status: statusFilter,
      siteStatus: siteStatusFilter,
      companyStatus: companyStatusFilter,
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
    SearchAttendanceApprovalList event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    final searchQuery = event.query.trim();
    search = searchQuery.isEmpty ? null : searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchAttendanceApprovalList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchAttendanceApprovalList event,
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
    ApplyAttendanceApprovalFilter event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    if (filtersLocked) return null;
    typeFilter = event.type;
    statusFilter = event.status;
    siteStatusFilter = event.siteStatus;
    companyStatusFilter = event.companyStatus;
    fromDateFilter = event.fromDate?.isEmpty ?? true ? null : event.fromDate;
    toDateFilter = event.toDate?.isEmpty ?? true ? null : event.toDate;
    add(const DebouncedSearchAttendanceApprovalList());
  }

  FutureOr<void> _onClearFilters(
    ClearAttendanceApprovalFilters event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    if (filtersLocked) return null;
    typeFilter = null;
    statusFilter = null;
    siteStatusFilter = null;
    companyStatusFilter = null;
    fromDateFilter = null;
    toDateFilter = null;
    add(const DebouncedSearchAttendanceApprovalList());
  }

  void _onRemoveItem(
    RemoveAttendanceApprovalItem event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    final list = List<AttendanceApprovalModel>.from(state.data)
      ..removeWhere((element) => element.id == event.approvalRequestId);
    emit(state.copyWith(data: list));
  }

  void _onUpdateItem(
    UpdateAttendanceApprovalItem event,
    Emitter<PaginationListState<AttendanceApprovalModel>> emit,
  ) {
    final list = List<AttendanceApprovalModel>.from(state.data);
    final index = list.indexWhere((element) => element.id == event.item.id);
    if (index != -1) {
      list[index] = event.item;
      emit(state.copyWith(data: list));
    }
  }

  Future<AttendanceApprovalModel?> getApprovalDetail(String approvalRequestId) async {
    try {
      return await processRequest(
        () => _repository.getApprovalDetail(approvalRequestId: approvalRequestId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return null;
    }
  }

  Future<bool> approveItem(String approvalRequestId) async {
    try {
      await processRequest(
        () => _repository.approveRequest(approvalRequestId: approvalRequestId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (payrollReview) {
        add(const RefreshPaginationList(showLoader: false));
      } else if (statusFilter == 1) {
        add(RemoveAttendanceApprovalItem(approvalRequestId));
      } else {
        final index = state.data.indexWhere((element) => element.id == approvalRequestId);
        if (index != -1) {
          final item = state.data[index];
          add(
            UpdateAttendanceApprovalItem(
              item.copyWith(
                companyStatus: 2,
                effectiveStatus: 2,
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
    required String approvalRequestId,
    required String rejectionReason,
    required int rejectionActionType,
    num? penaltyAmount,
    String? penaltyOptionId,
  }) async {
    try {
      await processRequest(
        () => _repository.rejectRequest(
          approvalRequestId: approvalRequestId,
          rejectionReason: rejectionReason,
          rejectionActionType: rejectionActionType,
          penaltyAmount: penaltyAmount,
          penaltyOptionId: penaltyOptionId,
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (payrollReview) {
        add(const RefreshPaginationList(showLoader: false));
      } else if (statusFilter == 1) {
        add(RemoveAttendanceApprovalItem(approvalRequestId));
      } else {
        final index = state.data.indexWhere((element) => element.id == approvalRequestId);
        if (index != -1) {
          final item = state.data[index];
          add(
            UpdateAttendanceApprovalItem(
              item.copyWith(
                companyStatus: 3,
                effectiveStatus: 3,
                rejectionReason: rejectionReason,
                rejectionActionType: rejectionActionType,
                penaltyAmount: penaltyAmount,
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
    required String approvalRequestId,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    try {
      await processRequest(
        () => _repository.revokeAttendancePenalty(
          approvalRequestId: approvalRequestId,
          revokeReason: revokeReason,
          attendanceAction: attendanceAction,
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (payrollReview) {
        add(const RefreshPaginationList(showLoader: false));
      } else {
        final index = state.data.indexWhere((element) => element.id == approvalRequestId);
        if (index != -1) {
          add(
            UpdateAttendanceApprovalItem(
              state.data[index].copyWith(
                penaltyRevoked: true,
                penaltyRevokeReason: revokeReason,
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
