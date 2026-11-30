import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'permission_list_response.g.dart';

@JsonSerializable()
class PermissionListResponse {
  @JsonKey(name: 'Guard Type')
  final List<PermissionData>? guardType;
  @JsonKey(name: 'Guard')
  final List<PermissionData>? guard;
  @JsonKey(name: 'Site')
  final List<PermissionData>? site;

  const PermissionListResponse({this.guardType, this.guard, this.site});

  factory PermissionListResponse.fromJson(Map<String, dynamic> json) => _$PermissionListResponseFromJson(json);

  Map<String, dynamic> toJson() => _$PermissionListResponseToJson(this);
}

@JsonSerializable()
final class PermissionData extends BaseEntity {
  final String? permissionName;
  final String? showName;
  final String? moduleName;

  const PermissionData({required super.id, this.permissionName, this.showName, this.moduleName});

  factory PermissionData.fromJson(Map<String, dynamic> json) => _$PermissionDataFromJson(json);

  Map<String, dynamic> toJson() => _$PermissionDataToJson(this);
}
