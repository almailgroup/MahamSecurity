import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/task_penalty_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/data/services/network/request/penalty_request.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/task_penalty_list_event.dart';

base class TaskPenaltyListBloc extends PaginationListBloc<TaskPenaltyModel> {
  TaskPenaltyListBloc(
    super.initialState, {
    required PenaltyRepository repository,
    required this.loadingHandler,
  }) : _repository = repository {
    on<SearchTaskPenaltyList>(_onSearch);
    on<DebouncedSearchTaskPenaltyList>(_performSearch);
    on<ApplyTaskPenaltyFilter>(_onApplyFilter);
    on<ClearTaskPenaltyFilters>(_onClearFilters);
    on<UpdateTaskPenaltyItem>(_onUpdateItem);
  }

  final PenaltyRepository _repository;
  final LoadingHandler loadingHandler;

  PenaltyRepository get repository => _repository;

  Timer? _debounce;
  String? search;
  int? decisionFilter;
  String? startDateFilter;
  String? endDateFilter;
  int? assigneeUserType;
  bool filtersLocked = false;

  bool get isFilterApplied => decisionFilter != null || startDateFilter != null || endDateFilter != null;

  @override
  Future<List<TaskPenaltyModel>> fetchListData(int page) {
    return _repository.getTaskPenalties(
      page: page,
      limit: pageSize,
      decision: decisionFilter,
      startDate: startDateFilter,
      endDate: endDateFilter,
      search: search,
      assigneeUserType: assigneeUserType,
    );
  }

  void applyAssigneeUserType(int? value) {
    if (assigneeUserType == value) return;
    assigneeUserType = value;
    add(const DebouncedSearchTaskPenaltyList());
  }

  FutureOr<void> _onSearch(
    SearchTaskPenaltyList event,
    Emitter<PaginationListState<TaskPenaltyModel>> emit,
  ) {
    final searchQuery = event.query.trim();
    search = searchQuery.isEmpty ? null : searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchTaskPenaltyList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchTaskPenaltyList event,
    Emitter<PaginationListState<TaskPenaltyModel>> emit,
  ) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilter(
    ApplyTaskPenaltyFilter event,
    Emitter<PaginationListState<TaskPenaltyModel>> emit,
  ) {
    if (filtersLocked) return null;
    decisionFilter = event.decision;
    startDateFilter = event.startDate?.isEmpty ?? true ? null : event.startDate;
    endDateFilter = event.endDate?.isEmpty ?? true ? null : event.endDate;
    add(const DebouncedSearchTaskPenaltyList());
  }

  FutureOr<void> _onClearFilters(
    ClearTaskPenaltyFilters event,
    Emitter<PaginationListState<TaskPenaltyModel>> emit,
  ) {
    if (filtersLocked) return null;
    decisionFilter = null;
    startDateFilter = null;
    endDateFilter = null;
    add(const DebouncedSearchTaskPenaltyList());
  }

  Future<bool> revokeItem({
    required String scheduledTaskId,
    required String revokeReason,
  }) async {
    try {
      await processRequest(
        () => _repository.revokeTaskPenalty(
          request: RevokeTaskPenaltyRequest(
            scheduledTaskId: scheduledTaskId,
            revokeReason: revokeReason,
          ),
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final index = state.data.indexWhere((element) => element.id == scheduledTaskId);
      if (index != -1) {
        add(
          UpdateTaskPenaltyItem(
            state.data[index].copyWith(
              incompletePenaltyDecision: 3,
              incompletePenaltyComments: revokeReason,
              incompletePenaltyDecidedAt: DateTime.now().toUtc(),
            ),
          ),
        );
      }
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  void _onUpdateItem(
    UpdateTaskPenaltyItem event,
    Emitter<PaginationListState<TaskPenaltyModel>> emit,
  ) {
    final list = List<TaskPenaltyModel>.from(state.data);
    final index = list.indexWhere((element) => element.id == event.item.id);
    if (index == -1) return;
    if (decisionFilter != null && decisionFilter != event.item.incompletePenaltyDecision) {
      list.removeAt(index);
    } else {
      list[index] = event.item;
    }
    emit(state.copyWith(data: list));
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
