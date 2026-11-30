import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/export_service.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/logic/task_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/logic/task_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';

import '../../../../../../../core/core.dart';

base class TaskDetailsBloc extends PaginationListBloc<ScheduleTaskResponse> with HydratedMixin {
  TaskDetailsBloc(
    super.initialState, {
    required this.taskRepository,
    required this.loadingHandler,
    required this.args,
  }) {
    hydrate();
    on<DeleteScheduleTaskDetails>(onDeleteScheduleTask);
    on<ApproveRejectTaskEvent>(onApproveRejectTask);
    on<RescheduleTaskEvent>(onRescheduleTask);
    on<ExportTaskDetailsEvent>(_exportTaskDetails);
    on<SelectAttemptIndexEvent>(_onSelectAttemptIndex);
    on<ClearAttemptSelectionsEvent>(_onClearAttemptSelections);
    on<ApplyTaskPenaltyEvent>(onApplyTaskPenalty);
    on<CancelSkippedTaskEvent>(onCancelSkippedTask);
    on<SearchTaskDetails>(_onSearchTaskDetails);
    on<OnApplyTaskDetailsFilterEvent>(_onApplyTaskDetailsFilter);
    on<ClearTaskDetailsFilters>(_onClearTaskDetailsFilters);
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  final TaskDetailsArgs? args;

  @override
  String get id => args?.id ?? '';

  @override
  Future<void> onRefreshPaginationList(
    RefreshPaginationList event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    final currentState = state as TaskDetailsState;
    emit(currentState.copyWith(loading: true, reachAtEnd: false));
    add(const FetchPaginationList());
  }

  @override
  PaginationListState<ScheduleTaskResponse>? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List)
            .map((e) => ScheduleTaskResponse.fromJson(e as Map<String, dynamic>))
            .toList();
        final currentState = state is TaskDetailsState ? state as TaskDetailsState : const TaskDetailsState();
        return currentState.copyWith(data: data);
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(PaginationListState<ScheduleTaskResponse> state) {
    return {
      'data': state.data.map((e) => e.toJson()).toList(),
    };
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ScheduleTaskResponse> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    final currentState = state is TaskDetailsState ? state as TaskDetailsState : const TaskDetailsState();
    emit(currentState.copyWith(data: list));
  }

  @override
  Future<List<ScheduleTaskResponse>> fetchListData(int page) async {
    final currentState = state as TaskDetailsState;
    return await taskRepository.getTaskDetailsList(
      page: page,
      taskId: args?.id ?? '',
      status: currentState.statusFilter,
      isApproved: currentState.approvalStatusFilter,
      startDate: currentState.startDateFilter,
      endDate: currentState.endDateFilter,
    );
  }

  void _onClearAttemptSelections(
    ClearAttemptSelectionsEvent event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) {
    final currentState = state is TaskDetailsState ? state as TaskDetailsState : const TaskDetailsState();
    emit(currentState.copyWith(selectedAttemptIndexMap: {}));
  }

  void _onSelectAttemptIndex(
    SelectAttemptIndexEvent event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) {
    final currentState = state is TaskDetailsState ? state as TaskDetailsState : const TaskDetailsState();
    final updatedMap = Map<int, int>.from(currentState.selectedAttemptIndexMap)
      ..[event.listIndex] = event.attemptIndex;
    emit(currentState.copyWith(selectedAttemptIndexMap: updatedMap));
  }

  Future<void> onDeleteScheduleTask(
    DeleteScheduleTaskDetails event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return taskRepository.deleteScheduleTask(taskId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> onApproveRejectTask(
    ApproveRejectTaskEvent event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return taskRepository.approveScheduledTask(
          scheduledTaskId: event.scheduledTaskId,
          isApproved: event.isApproved,
        );
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        add(const RefreshPaginationList());
        EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> onCancelSkippedTask(
    CancelSkippedTaskEvent event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return taskRepository.cancelSkippedScheduledTask(scheduledTaskId: event.scheduledTaskId);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        add(const RefreshPaginationList());
        event.onSuccess();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> onRescheduleTask(
    RescheduleTaskEvent event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return taskRepository.rescheduleScheduledTask(
          scheduledTaskId: event.scheduledTaskId,
          rescheduleReason: event.rescheduleReason,
          rescheduleDate: event.rescheduleDate,
        );
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        add(const RefreshPaginationList());
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> onApplyTaskPenalty(
    ApplyTaskPenaltyEvent event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return taskRepository.applyTaskPenalty(
          scheduledTaskId: event.scheduledTaskId,
          guardId: event.guardId,
          amount: event.amount,
          comments: event.comments,
          penaltyOptionId: event.penaltyOptionId,
          latitude: event.latitude,
          longitude: event.longitude,
        );
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        add(const RefreshPaginationList());
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }


  Future<void> _exportTaskDetails(ExportTaskDetailsEvent event, Emitter<PaginationListState<ScheduleTaskResponse>> emit) async {
    try {
      event.onStart();

      final Map<String, dynamic> queryParams = {
        if (args?.id != null) 'taskId': args!.id,
        'exportType': event.exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = event.exportType == 1 ? ExportType.excel : ExportType.pdf;

      final filePath = await exportService.downloadFile(
        endpoint: '/task/export-scheduled-task-detail',
        queryParameters: queryParams,
        fileNamePrefix: 'scheduled-task-detail',
        exportType: type,
      );
      event.onStop();
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      event.onStop();
      handleError(error, stackTrace);
    }
  }

  void _onSearchTaskDetails(
    SearchTaskDetails event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) {
    final currentState = state as TaskDetailsState;
    emit(currentState.copyWith(search: event.query));
    add(const RefreshPaginationList());
  }

  void _onApplyTaskDetailsFilter(
    OnApplyTaskDetailsFilterEvent event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) {
    final currentState = state as TaskDetailsState;
    emit(currentState.copyWith(
      statusFilter: event.status,
      approvalStatusFilter: event.approvalStatus,
      startDateFilter: event.startDate,
      endDateFilter: event.endDate,
    ));
    add(const RefreshPaginationList());
  }

  void _onClearTaskDetailsFilters(
    ClearTaskDetailsFilters event,
    Emitter<PaginationListState<ScheduleTaskResponse>> emit,
  ) {
    final currentState = state as TaskDetailsState;
    emit(TaskDetailsState(
      data: currentState.data,
      reachAtEnd: currentState.reachAtEnd,
      error: currentState.error,
      loading: currentState.loading,
      args: currentState.args,
      selectedAttemptIndexMap: currentState.selectedAttemptIndexMap,
      // all filters cleared by default
    ));
    add(const RefreshPaginationList());
  }
}
