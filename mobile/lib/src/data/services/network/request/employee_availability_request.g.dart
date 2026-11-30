// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'employee_availability_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EmployeeAvailabilityRequest _$EmployeeAvailabilityRequestFromJson(
  Map<String, dynamic> json,
) => EmployeeAvailabilityRequest(
  page: (json['page'] as num).toInt(),
  limit: (json['limit'] as num).toInt(),
  search: json['search'] as String?,
  daysLeft: json['daysLeft'] as String?,
  exactMatch: json['exactMatch'] as bool? ?? false,
  assigneeUserType: (json['assigneeUserType'] as num?)?.toInt(),
);

Map<String, dynamic> _$EmployeeAvailabilityRequestToJson(
  EmployeeAvailabilityRequest instance,
) => <String, dynamic>{
  'page': instance.page,
  'limit': instance.limit,
  'search': ?instance.search,
  'daysLeft': ?instance.daysLeft,
  'exactMatch': instance.exactMatch,
  'assigneeUserType': ?instance.assigneeUserType,
};
