import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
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
  }) {
    on<DeleteTaskList>(onDeleteTask);
    on<SearchTaskList>(_onSearchTaskList);
    on<DebouncedSearchTaskList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetGuardList>(_getGuardList);
    on<ClearTaskFilters>(_onClearFilters);
  }

  final GuardRepository guardRepository;
  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;
  TaskType selectType = TaskType.all;
  String? startDate;
  String? endDate;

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
    }
  }

  @override
  Future<List<TaskResponseData>> fetchListData(int page) => _getList(page);

  Future<List<TaskResponseData>> _getList(int page) async {
    return taskRepository.getTaskList(
      page: page,
      search: search,
      endDate: endDate,
      startDate: startDate,
      guardId: selectGuard?.id,
      type: selectType.value,
    );
  }

  bool get isFilterApplied {
    return startDate != null || endDate != null || selectType != TaskType.all || selectGuard != null;
  }

  FutureOr<void> _onClearFilters(ClearTaskFilters event, Emitter<PaginationListState<TaskResponseData>> emit) {
    startDate = null;
    endDate = null;
    selectType = TaskType.all;
    selectGuard = null;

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
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<TaskResponseData>> emit) {
    if (!event.selectGuard.isNullOrEmpty) {
      selectGuard = guardList?.firstWhereOrNull((element) => element.name == event.selectGuard);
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
    add(const DebouncedSearchTaskList());
  }

  Future<void> _getGuardList(GetGuardList event, Emitter<PaginationListState<TaskResponseData>> emit) async {
    try {
      final result = await processRequest(guardRepository.getGuardList);
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
