import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/role_permission_repository.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/logic/role_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class RoleListBloc extends PaginationListBloc<RoleListResponse> {
  RoleListBloc(super.initialState, {required this.rolePermissionRepository, required this.loadingHandler}) {
    on<DeleteRoleData>(_onDeleteRoleData);
    on<UpdateRoleStatus>(_onUpdateRoleStatus);
    on<SearchRollList>(_onSearchRollList);
    on<DebouncedSearchRollList>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
    on<ClearRoleFilters>(_onClearRoleFilters);
  }

  bool get isFilterApplied => selectStatus != null && selectStatus != ActiveStatus.all;

  final RolePermissionRepository rolePermissionRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;
  @override
  Future<List<RoleListResponse>> fetchListData(int page) => _getList(page);

  Future<List<RoleListResponse>> _getList(int page) async {
    return rolePermissionRepository.getRoleList(page: page, search: search, isActive: selectStatus?.value);
  }

  Future<void> _onDeleteRoleData(DeleteRoleData event, Emitter<PaginationListState<RoleListResponse>> emit) async {
    try {
      final result = await processRequest(
        () {
          return rolePermissionRepository.deleteRole(id: event.id);
        },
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
    final List<RoleListResponse> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  Future<void> _onUpdateRoleStatus(UpdateRoleStatus event, Emitter<PaginationListState<RoleListResponse>> emit) async {
    try {
      final result = await processRequest(() {
        return rolePermissionRepository.updateRoleStatus(id: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        updateStatusData(emit, event.id);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void updateStatusData(Emitter<PaginationListState> emit, String id) {
    final List<RoleListResponse> list = List.from(state.data);
    int index = list.indexWhere((e) => e.id == id);
    if (index != -1) {
      list[index] = list[index].copyWith(
        status: list[index].status == ActiveStatus.active.value
            ? ActiveStatus.inactive.value
            : ActiveStatus.active.value,
      );
    }
    emit(state.copyWith(data: list));
  }

  FutureOr<void> _onSearchRollList(SearchRollList event, Emitter<PaginationListState<RoleListResponse>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchRollList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchRollList event,
    Emitter<PaginationListState<RoleListResponse>> emit,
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

  FutureOr<void> _changeStatusEvent(ChangeStatusEvent event, Emitter<PaginationListState<RoleListResponse>> emit) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull(
            (element) => element.getLocalizedValue() == event.selectStatus,
          ) ??
          ActiveStatus.all;
      add(const DebouncedSearchRollList());
    }
  }

  FutureOr<void> _onClearRoleFilters(
    ClearRoleFilters event,
    Emitter<PaginationListState<RoleListResponse>> emit,
  ) {
    selectStatus = ActiveStatus.all;
    add(const DebouncedSearchRollList());
  }
}
