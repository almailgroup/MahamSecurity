import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/role_permission_repository.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/logic/supervisor_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class SupervisorListBloc extends PaginationListBloc<SupervisorResponseData> {
  SupervisorListBloc(super.initialState, {required this.rolePermissionRepository, required this.loadingHandler}) {
    on<DeleteSupervisor>(onDeleteSupervisor);
    on<ActiveDeActiveSupervisor>(activeInactiveSupervisor);
    on<SearchSupervisorList>(_onSearchSupervisorList);
    on<DebouncedSearchSupervisorList>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
    on<ClearSupervisorFilters>(_onClearSupervisorFilters);
  }

  bool get isFilterApplied => selectStatus != null && selectStatus != ActiveStatus.all;

  final RolePermissionRepository rolePermissionRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;
  @override
  Future<List<SupervisorResponseData>> fetchListData(int page) => _getList(page);

  Future<List<SupervisorResponseData>> _getList(int page) async {
    return rolePermissionRepository.getSupervisorList(page: page, search: search, isActive: selectStatus?.value);
  }

  Future<void> onDeleteSupervisor(
    DeleteSupervisor event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(
        () => rolePermissionRepository.deleteSupervisor(supervisorId: event.id),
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

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<SupervisorResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  Future<void> activeInactiveSupervisor(
    ActiveDeActiveSupervisor event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) async {
    try {
      await processRequest(() {
        return rolePermissionRepository.activeInactiveSupervisor(supervisorId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      activeDeActiveGuard(emit, event.id, event.index);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void activeDeActiveGuard(Emitter<PaginationListState> emit, String id, int index) {
    final List<SupervisorResponseData> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive: list[index].isActive == 1 ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }

  FutureOr<void> _onSearchSupervisorList(
    SearchSupervisorList event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchSupervisorList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchSupervisorList event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _changeStatusEvent(
    ChangeStatusEvent event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull(
            (element) => element.getLocalizedValue() == event.selectStatus,
          ) ??
          ActiveStatus.all;
      add(const DebouncedSearchSupervisorList());
    }
  }

  FutureOr<void> _onClearSupervisorFilters(
    ClearSupervisorFilters event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchSupervisorList());
  }
}
