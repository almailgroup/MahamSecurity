import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/role_list_view.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class AddRoleState extends Equatable with FormzMixin {
  const AddRoleState({
    this.roleName = const ExtraInput.pure(),
    this.selectPermissionList = const [],
    this.permissionListResponse,
    this.status = const ProgressStatus.initial(),
    this.args,
    this.isSelectAll = false,
  });

  final ExtraInput roleName;
  final List<String> selectPermissionList;
  final Map<String, List<Map<String, dynamic>>>? permissionListResponse;
  final ProgressStatus<bool> status;
  final AddRoleArgs? args;
  final bool isSelectAll;

  @override
  List<Object?> get props => [roleName, selectPermissionList, permissionListResponse, status, args, isSelectAll];

  @override
  List<FormzInput<Object, Object?>> get inputs => [roleName];

  AddRoleState copyWith({
    ExtraInput? roleName,
    List<String>? selectPermissionList,
    Map<String, List<Map<String, dynamic>>>? permissionListResponse,
    ProgressStatus<bool>? status,
    AddRoleArgs? args,
    bool? isSelectAll,
  }) {
    return AddRoleState(
      roleName: roleName ?? this.roleName,
      selectPermissionList: selectPermissionList ?? this.selectPermissionList,
      permissionListResponse: permissionListResponse ?? this.permissionListResponse,
      status: status ?? this.status,
      args: args ?? this.args,
      isSelectAll: isSelectAll ?? this.isSelectAll,
    );
  }
}
