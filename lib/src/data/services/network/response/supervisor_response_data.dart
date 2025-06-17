import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';

part 'supervisor_response_data.g.dart';

@JsonSerializable()
class SupervisorResponseData extends Equatable {
  const SupervisorResponseData({
    this.id,
    this.name,
    this.email,
    this.mobile,
    this.moduleType,
    this.profileImage,
    this.isActive,
    this.companyId,
    this.packageId,
    this.roleId,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? moduleType;
  final String? profileImage;
  final int? isActive;
  final String? companyId;
  final dynamic packageId;
  final RoleListResponse? roleId;

  factory SupervisorResponseData.fromJson(Map<String, dynamic> json) => _$SupervisorResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$SupervisorResponseDataToJson(this);

  @override
  List<Object?> get props => [
    id, name, email, mobile, profileImage, isActive, companyId, packageId, roleId, ];

  SupervisorResponseData copyWith({
    String? id,
    String? name,
    String? email,
    String? mobile,
    String? moduleType,
    String? profileImage,
    int? isActive,
    String? companyId,
    dynamic packageId,
    RoleListResponse? roleId,
  }) {
    return SupervisorResponseData(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      moduleType: moduleType ?? this.moduleType,
      profileImage: profileImage ?? this.profileImage,
      isActive: isActive ?? this.isActive,
      companyId: companyId ?? this.companyId,
      packageId: packageId ?? this.packageId,
      roleId: roleId ?? this.roleId,
    );
  }
}
