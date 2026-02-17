sealed class AddRoleEvent {}

class FetchPermissionList extends AddRoleEvent {
  FetchPermissionList();
}

class GetSelectPermissionList extends AddRoleEvent {
  GetSelectPermissionList();
}

class OnAddRole extends AddRoleEvent {
  OnAddRole();
}

class OnUpdateRole extends AddRoleEvent {
  OnUpdateRole();
}

class OnChangeRoleName extends AddRoleEvent {
  OnChangeRoleName(this.value);

  final String value;
}

class OnChangeSelectPermission extends AddRoleEvent {
  OnChangeSelectPermission(this.id);

  final String id;
}

class OnSelectAllPermission extends AddRoleEvent {
  OnSelectAllPermission();
}

class OnToggleModuleSelection extends AddRoleEvent {
  final String module;
  final bool isSelected;

  OnToggleModuleSelection({required this.module, required this.isSelected});
}
