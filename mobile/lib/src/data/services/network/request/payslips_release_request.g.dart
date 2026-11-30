// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payslips_release_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayslipsReleaseRequest _$PayslipsReleaseRequestFromJson(
  Map<String, dynamic> json,
) => PayslipsReleaseRequest(
  guardIds: (json['guardIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  month: (json['month'] as num).toInt(),
  year: (json['year'] as num).toInt(),
  assigneeUserType: (json['assigneeUserType'] as num?)?.toInt(),
);

Map<String, dynamic> _$PayslipsReleaseRequestToJson(
  PayslipsReleaseRequest instance,
) => <String, dynamic>{
  'guardIds': instance.guardIds,
  'month': instance.month,
  'year': instance.year,
  'assigneeUserType': instance.assigneeUserType,
};
