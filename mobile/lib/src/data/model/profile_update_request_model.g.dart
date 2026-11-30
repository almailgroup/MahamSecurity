// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'profile_update_request_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ProfileUpdateRequestModel _$ProfileUpdateRequestModelFromJson(
  Map<String, dynamic> json,
) => ProfileUpdateRequestModel(
  id: json['_id'] as String?,
  employee: json['employee'] == null
      ? null
      : ProfileUpdateEmployee.fromJson(
          json['employee'] as Map<String, dynamic>,
        ),
  site: json['site'] == null
      ? null
      : ProfileUpdateSite.fromJson(json['site'] as Map<String, dynamic>),
  status: (json['status'] as num?)?.toInt(),
  companyStatus: (json['companyStatus'] as num?)?.toInt(),
  siteStatus: (json['siteStatus'] as num?)?.toInt(),
  changes: (json['changes'] as List<dynamic>?)
      ?.map((e) => ProfileUpdateChange.fromJson(e as Map<String, dynamic>))
      .toList(),
  rejectionReason: json['rejectionReason'] as String?,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$ProfileUpdateRequestModelToJson(
  ProfileUpdateRequestModel instance,
) => <String, dynamic>{
  '_id': instance.id,
  'employee': instance.employee,
  'site': instance.site,
  'status': instance.status,
  'companyStatus': instance.companyStatus,
  'siteStatus': instance.siteStatus,
  'changes': instance.changes,
  'rejectionReason': instance.rejectionReason,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
};

ProfileUpdateEmployee _$ProfileUpdateEmployeeFromJson(
  Map<String, dynamic> json,
) => ProfileUpdateEmployee(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  profileImage: json['profileImage'] as String?,
);

Map<String, dynamic> _$ProfileUpdateEmployeeToJson(
  ProfileUpdateEmployee instance,
) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'profileImage': instance.profileImage,
};

ProfileUpdateSite _$ProfileUpdateSiteFromJson(Map<String, dynamic> json) =>
    ProfileUpdateSite(
      id: json['_id'] as String?,
      name: json['name'] as String?,
    );

Map<String, dynamic> _$ProfileUpdateSiteToJson(ProfileUpdateSite instance) =>
    <String, dynamic>{'_id': instance.id, 'name': instance.name};

ProfileUpdateChange _$ProfileUpdateChangeFromJson(Map<String, dynamic> json) =>
    ProfileUpdateChange(
      field: json['field'] as String?,
      currentValue: json['currentValue'] as String?,
      requestedValue: json['requestedValue'] as String?,
    );

Map<String, dynamic> _$ProfileUpdateChangeToJson(
  ProfileUpdateChange instance,
) => <String, dynamic>{
  'field': instance.field,
  'currentValue': instance.currentValue,
  'requestedValue': instance.requestedValue,
};
