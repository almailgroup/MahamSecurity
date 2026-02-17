// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_attendance_setting_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateAttendanceSettingModel _$UpdateAttendanceSettingModelFromJson(
  Map<String, dynamic> json,
) => UpdateAttendanceSettingModel(
  id: json['id'] as String?,
  companyId: json['companyId'] as String?,
  type: (json['type'] as num?)?.toInt(),
  days: (json['days'] as num?)?.toInt(),
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  companyDetails: json['companyDetails'] == null
      ? null
      : CompanyDetailsModel.fromJson(
          json['companyDetails'] as Map<String, dynamic>,
        ),
);

Map<String, dynamic> _$UpdateAttendanceSettingModelToJson(
  UpdateAttendanceSettingModel instance,
) => <String, dynamic>{
  'id': instance.id,
  'companyId': instance.companyId,
  'type': instance.type,
  'days': instance.days,
  'isDeleted': instance.isDeleted,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'companyDetails': instance.companyDetails,
};

CompanyDetailsModel _$CompanyDetailsModelFromJson(Map<String, dynamic> json) =>
    CompanyDetailsModel(
      name: json['name'] as String?,
      email: json['email'] as String?,
    );

Map<String, dynamic> _$CompanyDetailsModelToJson(
  CompanyDetailsModel instance,
) => <String, dynamic>{'name': instance.name, 'email': instance.email};
