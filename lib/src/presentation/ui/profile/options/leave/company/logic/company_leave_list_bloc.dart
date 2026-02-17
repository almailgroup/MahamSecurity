import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class CompanyLeaveHistoryBloc extends PaginationListBloc<LeaveResponseData> {
  CompanyLeaveHistoryBloc(super.initialState, {required this.leaveRepository, required this.loadingHandler}) {
    on<ApproveLeave>(_approveLeave);
    on<RejectLeave>(_rejectLeave);
    on<SearchLeaveList>(_onSearchScheduleList);
    on<DebouncedSearchLeaveList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<ClearLeaveFilters>(_onClearLeaveFilters);
  }

  final LeaveRepository leaveRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  LeaveRequestStatus? selectStatus = LeaveRequestStatus.all;
  LeavePolicy? selectLeaveType = LeavePolicy.all;
  String? fromDate;
  String? toDate;

  @override
  Future<List<LeaveResponseData>> fetchListData(int page) => _getList(page);

  Future<List<LeaveResponseData>> _getList(int page) async {
    return leaveRepository.getLeaveList(
      page: page,
      search: search,
      status: selectStatus?.value,
      leaveType: selectLeaveType?.value,
      startDate: fromDate,
      endDate: toDate,
    );
  }

  bool get isFilterApplied {
    return (selectStatus != null && selectStatus != LeaveRequestStatus.all) ||
        (selectLeaveType != null && selectLeaveType != LeavePolicy.all) ||
        fromDate != null ||
        toDate != null;
  }

  Future<void> _approveLeave(ApproveLeave event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    try {
      await processRequest(
        () => leaveRepository.approveLeave(leaveId: event.id),
        loadingHandler: loadingHandler.handleLoading,
      );
      updateLeaveStatus(emit, event.id, LeaveRequestStatus.approved);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _rejectLeave(RejectLeave event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    try {
      bool? data = await processRequest(
        () => leaveRepository.rejectLeave(leaveId: event.id, rejectionReason: event.reason),
        loadingHandler: loadingHandler.handleLoading,
      );
      if (data ?? false) {
        updateLeaveStatus(emit, event.id, LeaveRequestStatus.rejected);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void updateLeaveStatus(Emitter<PaginationListState<LeaveResponseData>> emit, String id, LeaveRequestStatus status) {
    final List<LeaveResponseData> list = List.from(state.data);

    final index = list.indexWhere((element) => element.id == id);
    if (index != -1) {
      final updatedItem = list[index].copyWith(status: status);
      list[index] = updatedItem;
      emit(state.copyWith(data: list));
    }
  }

  FutureOr<void> _onSearchScheduleList(SearchLeaveList event, Emitter<PaginationListState<LeaveResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchLeaveList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchLeaveList event,
    Emitter<PaginationListState<LeaveResponseData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<LeaveResponseData>> emit) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus = LeaveRequestStatus.values.firstWhereOrNull((element) {
        return element.name.toLowerCase() ==
            LeaveRequestStatus.values
                .firstWhere((element) => element.getLocalizedValue() == event.selectStatus)
                .name
                .toLowerCase();
      });
    }
    if (!event.selectLeaveType.isNullOrEmpty) {
      selectLeaveType = LeavePolicy.values.firstWhereOrNull((element) {
        return element.name ==
            LeavePolicy.values.firstWhere((element) => element.getLocalizedValue() == event.selectLeaveType).name;
      });
    }

    if (event.startDate != null) {
      if (event.startDate!.isEmpty) {
        fromDate = null;
      } else {
        fromDate = event.startDate;
      }
    }
    if (event.endDate != null) {
      if (event.endDate!.isEmpty) {
        toDate = null;
      } else {
        toDate = event.endDate;
      }
    }
    add(const DebouncedSearchLeaveList());
  }

  FutureOr<void> _onClearLeaveFilters(ClearLeaveFilters event, Emitter<PaginationListState<LeaveResponseData>> emit) {
    search = null;
    selectStatus = LeaveRequestStatus.all;
    selectLeaveType = LeavePolicy.all;
    fromDate = null;
    toDate = null;

    add(const DebouncedSearchLeaveList());
  }
}
