import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_options/logic/penalty_option_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class PenaltyOptionListBloc extends PaginationListBloc<PenaltyOptionModel> {
  PenaltyOptionListBloc(
    super.initialState, {
    required PenaltyRepository repository,
    required this.loadingHandler,
  }) : _repository = repository {
    on<SearchPenaltyOptionList>(_onSearch);
    on<DebouncedSearchPenaltyOptionList>(_performSearch);
    on<ChangePenaltyOptionStatusFilter>(_onChangeStatus);
    on<ClearPenaltyOptionFilters>(_onClearFilters);
    on<TogglePenaltyOptionStatus>(_onToggleStatus);
  }

  final PenaltyRepository _repository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;

  bool get isFilterApplied => selectStatus != null && selectStatus != ActiveStatus.all;

  @override
  Future<List<PenaltyOptionModel>> fetchListData(int page) {
    return _repository.getPenaltyOptionList(
      page: page,
      limit: pageSize,
      search: search,
      isActive: selectStatus?.value,
    );
  }

  void _onSearch(SearchPenaltyOptionList event, Emitter<PaginationListState<PenaltyOptionModel>> emit) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchPenaltyOptionList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchPenaltyOptionList event,
    Emitter<PaginationListState<PenaltyOptionModel>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await fetchListData(1);
      emit(PaginationListState<PenaltyOptionModel>(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  void _onChangeStatus(
    ChangePenaltyOptionStatusFilter event,
    Emitter<PaginationListState<PenaltyOptionModel>> emit,
  ) {
    if (event.selectStatus == null || event.selectStatus!.isEmpty) return;
    selectStatus =
        ActiveStatus.values.firstWhereOrNull(
          (element) => element.getLocalizedValue() == event.selectStatus,
        ) ??
        ActiveStatus.all;
    add(const DebouncedSearchPenaltyOptionList());
  }

  void _onClearFilters(
    ClearPenaltyOptionFilters event,
    Emitter<PaginationListState<PenaltyOptionModel>> emit,
  ) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchPenaltyOptionList());
  }

  Future<void> _onToggleStatus(
    TogglePenaltyOptionStatus event,
    Emitter<PaginationListState<PenaltyOptionModel>> emit,
  ) async {
    try {
      await processRequest(
        () => _repository.togglePenaltyOptionStatus(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<PenaltyOptionModel>.from(state.data);
      final item = list[event.index];
      list[event.index] = item.copyWith(
        isActive: item.isActive == ActiveStatus.active.value
            ? ActiveStatus.inactive.value
            : ActiveStatus.active.value,
      );
      emit(state.copyWith(data: list));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
