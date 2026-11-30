import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';

base class CompanyLeaveHistoryBloc extends PaginationListBloc<LeaveResponseData> {
  CompanyLeaveHistoryBloc(
    super.initialState, {
    required this.leaveRepository,
    required this.loadingHandler,
    required this.localStorageService,
    SiteData? initialSite,
    this.filterByAssigneeType = false,
  }) {
    on<ApproveLeave>(_approveLeave);
    on<RejectLeave>(_rejectLeave);
    on<CancelCompanyLeave>(_cancelLeave);
    on<SearchLeaveList>(_onSearchScheduleList);
    on<DebouncedSearchLeaveList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<ClearLeaveFilters>(_onClearLeaveFilters);
    on<ChangeLeaveWorkforceTab>(_onChangeWorkforceTab);
    on<ExportLeaveListEvent>(_exportLeaveList);
    siteId = initialSite?.id;
  }

  final LeaveRepository leaveRepository;
  final LoadingHandler loadingHandler;
  final LocalStorageService localStorageService;
  final bool filterByAssigneeType;
  int assigneeUserType = UserType.guard.value;
  Timer? _debounce;
  String? search;
  String? siteId;
  LeaveRequestStatus? selectStatus = LeaveRequestStatus.all;
  LeavePolicy? selectLeaveType = LeavePolicy.all;
  String? fromDate;
  String? toDate;

  @override
  Future<List<LeaveResponseData>> fetchListData(int page) => _getList(page);

  Future<List<LeaveResponseData>> _getList(int page) async {
    final userData = localStorageService.userData;
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSites = {UserType.siteSupervisor}.contains(userType);
    if (isSites) {
      return leaveRepository.getSiteLeaveList(
        page: page,
        search: search,
        status: selectStatus?.value,
        leaveType: selectLeaveType?.value,
        startDate: fromDate,
        endDate: toDate,
        assigneeUserType: UserType.guard.value,
      );
    }
    return leaveRepository.getLeaveList(
      page: page,
      search: search,
      status: selectStatus?.value,
      leaveType: selectLeaveType?.value,
      startDate: fromDate,
      endDate: toDate,
      siteId: siteId,
      assigneeUserType: filterByAssigneeType ? assigneeUserType : null,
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
      _applyDecision(emit, event.id, LeaveRequestStatus.approved);
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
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
        _applyDecision(emit, event.id, LeaveRequestStatus.rejected);
        EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _cancelLeave(CancelCompanyLeave event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    try {
      final data = await processRequest(
        () => leaveRepository.cancelLeave(leaveId: event.id),
        loadingHandler: loadingHandler.handleLoading,
      );
      if (data ?? false) {
        _applyDecision(emit, event.id, LeaveRequestStatus.cancelled);
        EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void _applyDecision(Emitter<PaginationListState<LeaveResponseData>> emit, String id, LeaveRequestStatus status) {
    final list = List<LeaveResponseData>.from(state.data);
    final index = list.indexWhere((element) => element.id == id);
    if (index == -1) return;

    final userType = UserType.values.firstWhereOrNull((element) => element.value == localStorageService.userData?.userType);
    final isSite = userType == UserType.siteSupervisor;
    final current = list[index];

    list[index] = switch (status) {
      LeaveRequestStatus.cancelled => current.copyWith(
        status: LeaveRequestStatus.cancelled,
        isCancelled: true,
        siteStatus: LeaveRequestStatus.rejected,
        companyStatus: LeaveRequestStatus.rejected,
      ),
      _ when isSite => current.copyWith(siteStatus: status),
      _ => current.copyWith(status: status, companyStatus: status),
    };
    emit(state.copyWith(data: list));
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

  void _onChangeWorkforceTab(
    ChangeLeaveWorkforceTab event,
    Emitter<PaginationListState<LeaveResponseData>> emit,
  ) {
    if (!filterByAssigneeType || assigneeUserType == event.assigneeUserType) return;
    assigneeUserType = event.assigneeUserType;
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

  Future<void> _exportLeaveList(
    ExportLeaveListEvent event,
    Emitter<PaginationListState<LeaveResponseData>> emit,
  ) async {
    event.onStart();
    try {
      final queryParams = {
        if (siteId != null) 'siteId': siteId,
        if (search != null && search!.isNotEmpty) 'search': search,
        if (fromDate != null) 'startDate': fromDate,
        if (toDate != null) 'endDate': toDate,
        if (selectStatus != null && selectStatus != LeaveRequestStatus.all) 'siteStatus': selectStatus?.value,
        if (selectStatus != null && selectStatus != LeaveRequestStatus.all) 'companyStatus': selectStatus?.value,
        if (filterByAssigneeType) 'assigneeUserType': assigneeUserType,
        'exportType': event.exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final filePath = await exportService.downloadFile(
        endpoint: '/leave/export',
        queryParameters: queryParams,
        fileNamePrefix: 'leave-list',
        exportType: ExportType.values.firstWhere((e) => e.value == event.exportType),
      );

      event.onSuccess(filePath);
    } catch (e, st) {
      handleError(e, st);
    } finally {
      event.onStop();
    }
  }
}
