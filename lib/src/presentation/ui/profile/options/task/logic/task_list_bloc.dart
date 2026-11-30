import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/export_service.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../../data/services/network/response/response.dart';

base class TaskListBloc extends PaginationListBloc<TaskResponseData> {
  TaskListBloc(
    super.initialState, {
    required this.taskRepository,
    required this.loadingHandler,
    required this.guardRepository,
    this.initialSite,
  }) {
    on<DeleteTaskList>(onDeleteTask);
    on<SearchTaskList>(_onSearchTaskList);
    on<DebouncedSearchTaskList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetGuardList>(_getGuardList);
    on<ClearTaskFilters>(_onClearFilters);
    on<ExportTaskListEvent>(_exportTaskList);
    siteId = initialSite?.id;
  }

  final GuardRepository guardRepository;
  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  final SiteData? initialSite;
  Timer? _debounce;
  String? search;
  String? siteId;
  List<SiteData>? siteList;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;
  TaskType selectType = TaskType.all;
  String? startDate;
  String? endDate;
  int? selectUserType;
  int? defaultUserType;
  int? selectStatus;
  int? selectPendingApproval;
  String? filterSiteId;

  Future<void> onDeleteTask(DeleteTaskList event, Emitter<PaginationListState<TaskResponseData>> emit) async {
    try {
      final result = await processRequest(
        () => taskRepository.deleteTask(taskId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  @override
  Future<List<TaskResponseData>> fetchListData(int page) => _getList(page);

  Future<List<TaskResponseData>> _getList(int page) {
    return taskRepository.getTaskList(
      page: page,
      search: search,
      endDate: endDate,
      startDate: startDate,
      guardId: selectGuard?.id,
      siteId: filterSiteId ?? siteId,
      type: selectType.value,
      userType: selectUserType,
      isActive: selectStatus,
      pendingApproval: selectPendingApproval,
    );
  }

  bool get isFilterApplied {
    return startDate != null || endDate != null || selectType != TaskType.all || selectGuard != null || (selectUserType != null && selectUserType != defaultUserType) || selectStatus != null || selectPendingApproval != null || filterSiteId != null;
  }

  FutureOr<void> _onClearFilters(ClearTaskFilters event, Emitter<PaginationListState<TaskResponseData>> emit) {
    startDate = null;
    endDate = null;
    selectType = TaskType.all;
    selectGuard = null;
    selectUserType = defaultUserType;
    selectStatus = null;
    selectPendingApproval = null;
    filterSiteId = null;

    add(const DebouncedSearchTaskList());
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<TaskResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  FutureOr<void> _onSearchTaskList(SearchTaskList event, Emitter<PaginationListState<TaskResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchTaskList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchTaskList event,
    Emitter<PaginationListState<TaskResponseData>> emit,
  ) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<TaskResponseData>> emit) {
    if (!event.selectGuard.isNullOrEmpty) {
      selectGuard = guardList?.firstWhereOrNull((element) => element.nameWithEmail == event.selectGuard || element.name == event.selectGuard);
    }
    if (!event.selectType.isNullOrEmpty) {
      selectType =
          TaskType.values.firstWhereOrNull(
            (element) =>
                element.name.toLowerCase() ==
                TaskType.values
                    .firstWhereOrNull((element) => element.getLocalizedValue() == event.selectType)
                    ?.name
                    .toLowerCase(),
          ) ??
          TaskType.all;
    }
    if (event.startDate != null) {
      if (event.startDate!.isEmpty) {
        startDate = null;
      } else {
        startDate = event.startDate;
      }
    }
    if (event.endDate != null) {
      if (event.endDate!.isEmpty) {
        endDate = null;
      } else {
        endDate = event.endDate;
      }
    }
    selectUserType = event.selectUserType != null ? int.tryParse(event.selectUserType!) : null;
    selectStatus = event.selectStatus;
    selectPendingApproval = event.pendingApproval;
    filterSiteId = event.selectSite;
    add(const DebouncedSearchTaskList());
  }

  Future<void> _getGuardList(GetGuardList event, Emitter<PaginationListState<TaskResponseData>> emit) async {
    try {
      final result = await processRequest(() => guardRepository.getGuardList(page: 0));
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _exportTaskList(ExportTaskListEvent event, Emitter<PaginationListState<TaskResponseData>> emit) async {
    try {
      event.onStart();

      final Map<String, dynamic> queryParams = {
        if (search?.isNotEmpty == true) 'search': search,
        if (selectType.value != null && selectType != TaskType.all) 'type': selectType.value,
        if (startDate != null) 'startDate': startDate,
        if (endDate != null) 'endDate': endDate,
        if (filterSiteId != null || siteId != null) 'siteManagementId': filterSiteId ?? siteId,
        if (selectGuard?.id != null) 'guardId': selectGuard!.id,
        if (selectUserType != null) 'userType': selectUserType,
        if (selectStatus != null) 'isActive': selectStatus,
        if (selectPendingApproval != null) 'pendingApproval': selectPendingApproval,
        'exportType': event.exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = event.exportType == 1 ? ExportType.excel : ExportType.pdf;

      final filePath = await exportService.downloadFile(
        endpoint: '/task/export-task-summary',
        queryParameters: queryParams,
        fileNamePrefix: 'task-summary',
        exportType: type,
      );
      event.onStop();
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      event.onStop();
      handleError(error, stackTrace);
    }
  }
}

final class EmployeeTaskListBloc extends TaskListBloc {
  EmployeeTaskListBloc(
    super.initialState, {
    required super.taskRepository,
    required super.guardRepository,
    required super.loadingHandler,
    required this.isSiteRole,
    this.filterByWorkforce = false,
    super.initialSite,
  }) {
    if (isSiteRole || filterByWorkforce) {
      defaultUserType = TaskAssigneeType.employee.userType;
      selectUserType = defaultUserType;
    }
  }

  final bool isSiteRole;
  final bool filterByWorkforce;

  void applyWorkforceType(int userType) {
    if (!filterByWorkforce || selectUserType == userType) return;
    selectUserType = userType;
    defaultUserType = userType;
    selectGuard = null;
    add(const DebouncedSearchTaskList());
  }
}
