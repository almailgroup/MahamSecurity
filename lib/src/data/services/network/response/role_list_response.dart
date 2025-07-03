import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'role_list_response.g.dart';

@JsonSerializable()
final class GetRoleDetails extends Equatable {
  const GetRoleDetails({this.allPermission});

  final RoleListResponse? allPermission;

  Map<String, dynamic> toJson() => _$GetRoleDetailsToJson(this);

  factory GetRoleDetails.fromJson(Map<String, dynamic> json) => _$GetRoleDetailsFromJson(json);

  @override
  List<Object?> get props => [allPermission];
}

@JsonSerializable()
base class RoleListResponse extends BaseEntity {
  const RoleListResponse({required super.id, this.roleName, this.status, this.permissions = const []});

  final String? roleName;
  final int? status;
  final List<PermissionDataList> permissions;

  @override
  List<Object?> get props => [id, roleName, status, permissions];

  Map<String, dynamic> toJson() => _$RoleListResponseToJson(this);

  factory RoleListResponse.fromJson(Map<String, dynamic> json) => _$RoleListResponseFromJson(json);

  RoleListResponse copyWith({String? roleName, int? status, List<PermissionDataList>? permissions}) {
    return RoleListResponse(
      id: id,
      roleName: roleName ?? this.roleName,
      status: status ?? this.status,
      permissions: permissions ?? this.permissions,
    );
  }
}

@JsonSerializable()
final class PermissionDataList extends BaseEntity {
  const PermissionDataList({required super.id, this.permissionName});

  final String? permissionName;

  PermissionDataList copyWith({String? permissionName}) {
    return PermissionDataList(id: id, permissionName: permissionName ?? this.permissionName);
  }

  Map<String, dynamic> toJson() => _$PermissionDataListToJson(this);

  factory PermissionDataList.fromJson(Map<String, dynamic> json) => _$PermissionDataListFromJson(json);
}

@JsonSerializable()
class RolePermissionResponse extends Equatable{
  final List<String> data;
  const RolePermissionResponse({ required this.data});
  @override
  List<Object?> get props => [data];
  Map<String, dynamic> toJson() => _$RolePermissionResponseToJson(this);


  factory RolePermissionResponse.fromJson(Map<String, dynamic> json) => _$RolePermissionResponseFromJson(json);

}
