import 'dart:async';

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
  }

  final RolePermissionRepository rolePermissionRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<RoleListResponse>> fetchListData(int page) async {
    return await rolePermissionRepository.getRoleList(limit: pageSize, page: page);
  }

  Future<void> _onDeleteRoleData(DeleteRoleData event, Emitter<PaginationListState<RoleListResponse>> emit) async {
    try {
      final result = await processRequest(() {
        return rolePermissionRepository.deleteRole(id: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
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
        status:
            list[index].status == ActiveStatus.active.value ? ActiveStatus.inactive.value : ActiveStatus.active.value,
      );
    }
    emit(state.copyWith(data: list));
  }
}
