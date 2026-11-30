import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class SiteSupervisorListBloc extends PaginationListBloc<SiteSupervisorListItem> {
  SiteSupervisorListBloc(
    super.initialState, {
    required this.gateway,
    required this.loadingHandler,
  }) {
    on<DeleteSiteSupervisor>(_onDelete);
    on<ToggleSiteSupervisorStatus>(_onToggleStatus);
    on<SearchSiteSupervisorList>(_onSearch);
    on<DebouncedSearchSiteSupervisorList>(_performSearch);
    on<ChangeSiteSupervisorStatusFilter>(_onStatusFilter);
    on<ClearSiteSupervisorFilters>(_onClearFilters);
  }

  final SiteSupervisorGateway gateway;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;

  bool get isFilterApplied => selectStatus != null && selectStatus != ActiveStatus.all;

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  @override
  Future<List<SiteSupervisorListItem>> fetchListData(int page) {
    return gateway.fetchList(page: page, search: search, isActive: selectStatus?.value);
  }

  Future<void> _onDelete(DeleteSiteSupervisor event, Emitter<PaginationListState<SiteSupervisorListItem>> emit) async {
    try {
      final result = await processRequest(
        () => gateway.deleteSupervisor(event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        final list = List<SiteSupervisorListItem>.from(state.data)..removeWhere((item) => item.id == event.id);
        emit(state.copyWith(data: list));
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onToggleStatus(
    ToggleSiteSupervisorStatus event,
    Emitter<PaginationListState<SiteSupervisorListItem>> emit,
  ) async {
    try {
      final result = await processRequest(
        () => gateway.updateStatus(event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        final list = List<SiteSupervisorListItem>.from(state.data);
        if (event.index < 0 || event.index >= list.length) return;
        final current = list[event.index];
        list[event.index] = current.copyWith(
          isActive: current.isActive == ActiveStatus.active.value
              ? ActiveStatus.inactive.value
              : ActiveStatus.active.value,
        );
        emit(state.copyWith(data: list));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onSearch(
    SearchSiteSupervisorList event,
    Emitter<PaginationListState<SiteSupervisorListItem>> emit,
  ) {
    search = event.query.trim().toLowerCase();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      if (!isClosed) add(const DebouncedSearchSiteSupervisorList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchSiteSupervisorList event,
    Emitter<PaginationListState<SiteSupervisorListItem>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  void _onStatusFilter(
    ChangeSiteSupervisorStatusFilter event,
    Emitter<PaginationListState<SiteSupervisorListItem>> emit,
  ) {
    if (event.selectStatus.isNullOrEmpty) return;
    selectStatus =
        ActiveStatus.values.firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus) ??
        ActiveStatus.all;
    add(const DebouncedSearchSiteSupervisorList());
  }

  FutureOr<void> _onClearFilters(
    ClearSiteSupervisorFilters event,
    Emitter<PaginationListState<SiteSupervisorListItem>> emit,
  ) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchSiteSupervisorList());
  }
}
