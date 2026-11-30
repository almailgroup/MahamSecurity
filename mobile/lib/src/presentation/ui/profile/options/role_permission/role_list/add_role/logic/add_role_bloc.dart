import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/role_permission_repository.dart';
import 'package:security_saas/src/data/services/network/request/add_role_request.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/logic/add_role_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/role_list_view.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class AddRoleBloc extends BaseBloc<AddRoleEvent, AddRoleState> {
  AddRoleBloc({
    required RolePermissionRepository rolePermissionRepository,
    required LoadingHandler loadingHandler,
    AddRoleArgs? args,
  }) : _rolePermissionRepository = rolePermissionRepository,
       _loadingHandler = loadingHandler,
       super(AddRoleState(args: args, roleName: ExtraInput.pure(args?.roleName))) {
    on<FetchPermissionList>(_onFetchPermissionList);
    on<GetSelectPermissionList>(_onGetSelectPermissionList);
    on<OnAddRole>(_onAddRole);
    on<OnUpdateRole>(_onUpdateRole);
    on<OnChangeRoleName>(_onChangeRoleName);
    on<OnChangeSelectPermission>(_onChangeSelectPermission);
    on<OnSelectAllPermission>(_onSelectAllPermission);
    on<OnToggleModuleSelection>(_onToggleModuleSelection);
  }

  final LoadingHandler _loadingHandler;
  final RolePermissionRepository _rolePermissionRepository;

  Future<void> _onFetchPermissionList(FetchPermissionList event, Emitter<AddRoleState> emit) async {
    try {
      final result = await processRequest(
        _rolePermissionRepository.getPermissionList,
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );

      final data = result as Map<dynamic, dynamic>;
      final Map<String, List<Map<String, dynamic>>> permissions = Map<String, List<Map<String, dynamic>>>.from(
        data.map((key, value) => MapEntry(key, List<Map<String, dynamic>>.from(value as List))),
      );

      emit(state.copyWith(permissionListResponse: permissions));
      add(GetSelectPermissionList());
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onChangeRoleName(OnChangeRoleName event, Emitter<AddRoleState> emit) {
    emit(state.copyWith(roleName: ExtraInput.dirty(event.value)));
  }

  Future<void> _onAddRole(OnAddRole event, Emitter<AddRoleState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _rolePermissionRepository.addRole(
          request: AddRoleRequest(roleName: state.roleName.value.trim(), permissionIds: state.selectPermissionList),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> _onUpdateRole(OnUpdateRole event, Emitter<AddRoleState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _rolePermissionRepository.editRole(
          request: AddRoleRequest(
            roleId: state.args?.roleId,
            roleName: state.roleName.value.trim(),
            permissionIds: state.selectPermissionList,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onChangeSelectPermission(OnChangeSelectPermission event, Emitter<AddRoleState> emit) {
    final List<String> list = List.from(state.selectPermissionList);
    list.contains(event.id) ? list.remove(event.id) : list.add(event.id);
    emit(state.copyWith(selectPermissionList: list, isSelectAll: list.length == getAllIds().length));
  }

  FutureOr<void> _onSelectAllPermission(OnSelectAllPermission event, Emitter<AddRoleState> emit) {
    List<String> list = List.from(state.selectPermissionList);

    if (!state.isSelectAll) {
      list = getAllIds();
    } else {
      list.clear();
    }

    emit(state.copyWith(selectPermissionList: list, isSelectAll: !state.isSelectAll));
  }

  List<String> getAllIds() {
    List<String> allIds = [];

    for (final value in state.permissionListResponse!.values) {
      for (final item in value) {
        String id = item['_id'] as String;
        allIds.add(id);
      }
    }
    return allIds;
  }

  Future<void> _onGetSelectPermissionList(GetSelectPermissionList event, Emitter<AddRoleState> emit) async {
    if (state.args?.roleId == null) return;
    try {
      GetRoleDetails? data = await processRequest(
        () => _rolePermissionRepository.getRoleDetails(id: state.args?.roleId ?? ''),
        loadingHandler: _loadingHandler.handleLoading,
      );

      final list = data?.allPermission?.permissions.map((e) => e.id).toList();
      if (data != null) {
        emit(state.copyWith(selectPermissionList: list, isSelectAll: list?.length == getAllIds().length));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onToggleModuleSelection(OnToggleModuleSelection event, Emitter<AddRoleState> emit) {
    final modulePermissions = state.permissionListResponse?[event.module] ?? [];
    final moduleIds = modulePermissions.map((item) => item['_id'] as String).toList();

    List<String> updatedList = List.from(state.selectPermissionList);

    if (event.isSelected) {
      for (final id in moduleIds) {
        if (!updatedList.contains(id)) updatedList.add(id);
      }
    } else {
      updatedList.removeWhere(moduleIds.contains);
    }

    emit(state.copyWith(selectPermissionList: updatedList, isSelectAll: updatedList.length == getAllIds().length));
  }
}
