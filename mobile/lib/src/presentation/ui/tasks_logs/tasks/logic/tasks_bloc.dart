import 'dart:async';
import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class TasksBloc extends PaginationListBloc<ScheduleTaskResponse> {
  TasksBloc(super.initialState, {required this.taskRepository, required this.loadingHandler}) {
    on<ChangeStatusValue>(_changeStatusValue);
    on<UpdateTaskInList>(_updateTaskInList);
    on<SearchSiteTaskList>(_onSearchSiteTaskList);
    on<DebouncedSearchSiteTaskList>(_onDebouncedSearchSiteTaskList, transformer: restartable());
    on<OnApplySiteFilterEvent>(_onApplySiteFilterEvent);
    on<ClearSiteTaskFilters>(_onClearFilters);
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  
  Timer? _debounce;
  String? search;
  TaskType selectType = TaskType.all;
  String? startDate;
  String? endDate;
  int? status;
  int? isApproved;

  bool get isFilterApplied {
    return startDate != null || endDate != null || selectType != TaskType.all || status != null || isApproved != null;
  }

  @override
  Future<List<ScheduleTaskResponse>> fetchListData(int page) async {
    return await taskRepository.getScheduledTaskList(
      page: page,
      search: search,
      type: selectType.value,
      status: status,
      isApproved: isApproved,
      startDate: startDate,
      endDate: endDate,
    );
  }

  void _onSearchSiteTaskList(SearchSiteTaskList event, Emitter<PaginationListState<ScheduleTaskResponse>> emit) {
    search = event.value;
    if (_debounce?.isActive ?? false) _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchSiteTaskList());
    });
  }

  FutureOr<void> _onDebouncedSearchSiteTaskList(
    DebouncedSearchSiteTaskList event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    emit(const PaginationListState(loading: true));
    try {
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplySiteFilterEvent(OnApplySiteFilterEvent event, Emitter<PaginationListState<ScheduleTaskResponse>> emit) {
    if (!event.selectType.isNullOrEmpty) {
      selectType = TaskType.fromLocalizedLabel(event.selectType!) ?? TaskType.all;
    }
    startDate = event.startDate.isNullOrEmpty ? null : event.startDate;
    endDate = event.endDate.isNullOrEmpty ? null : event.endDate;
    status = event.status;
    isApproved = event.isApproved;
    add(const DebouncedSearchSiteTaskList());
  }

  FutureOr<void> _onClearFilters(ClearSiteTaskFilters event, Emitter<PaginationListState<ScheduleTaskResponse>> emit) {
    startDate = null;
    endDate = null;
    selectType = TaskType.all;
    status = null;
    isApproved = null;
    add(const DebouncedSearchSiteTaskList());
  }

  /// NOTE: [ChangeStatusValue] is NOT dispatched from any UI component.
  /// Guards update tasks via [AttachNotesDocumentsView] which supports
  /// type 1 (status), type 2 (notes/docs), and type 3 (both) payloads.
  /// This handler only covers type-1 (status-only) updates and is kept
  /// for potential future inline status dropdowns on the task list.
  Future<void> _changeStatusValue(
    ChangeStatusValue event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    final oldTask = state.data.firstWhereOrNull((e) => e.id == event.taskId);
    final oldStatus = oldTask?.status;

    if (oldStatus == null) return;

    changeStatusLocally(emit, event.taskId, event.value);

    try {
      await processRequest(
        () => taskRepository.updateScheduleTaskStatus(taskId: event.taskId, status: event.value.value ?? 0),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
    } catch (error, stackTrace) {
      changeStatusLocally(emit, event.taskId, oldStatus);
      handleError(error, stackTrace);
    }
  }

  void changeStatusLocally(Emitter<PaginationListState> emit, String id, TasksStatus value) {
    final list = List<ScheduleTaskResponse>.from(state.data);
    final index = list.indexWhere((e) => e.id == id);
    if (index != -1) list[index] = list[index].copyWith(status: value);
    emit(state.copyWith(data: list));
  }

  void _updateTaskInList(UpdateTaskInList event, Emitter<PaginationListState<ScheduleTaskResponse>> emit) {
    final taskId = event.updatedTask.id;
    if (taskId == null) return;
    final list = List<ScheduleTaskResponse>.from(state.data);
    final index = list.indexWhere((e) => e.id == taskId);
    if (index == -1) return;
    final existing = list[index];
    list[index] = event.updatedTask.copyWith(
      guard: existing.guard,
      taskDocuments: existing.taskDocuments,
    );
    emit(state.copyWith(data: list));
  }
}
