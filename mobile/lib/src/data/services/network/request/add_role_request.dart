import 'package:json_annotation/json_annotation.dart';

part 'add_role_request.g.dart';

@JsonSerializable(includeIfNull: false)
class AddRoleRequest {
  final String? roleId;
  final String? roleName;
  final List<String>? permissionIds;

  const AddRoleRequest({this.roleId, this.roleName, this.permissionIds});

  factory AddRoleRequest.fromJson(Map<String, dynamic> json) => _$AddRoleRequestFromJson(json);

  Map<String, dynamic> toJson() => _$AddRoleRequestToJson(this);
}
