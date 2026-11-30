// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visitor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitorRunningScheduleResponse _$VisitorRunningScheduleResponseFromJson(
  Map<String, dynamic> json,
) => VisitorRunningScheduleResponse(
  data: json['data'] == null
      ? null
      : VisitorRunningScheduleData.fromJson(
          json['data'] as Map<String, dynamic>,
        ),
);

Map<String, dynamic> _$VisitorRunningScheduleResponseToJson(
  VisitorRunningScheduleResponse instance,
) => <String, dynamic>{'data': instance.data};

VisitorRunningScheduleData _$VisitorRunningScheduleDataFromJson(
  Map<String, dynamic> json,
) => VisitorRunningScheduleData(
  site: json['site'] == null
      ? null
      : SiteData.fromJson(json['site'] as Map<String, dynamic>),
  id: json['_id'] as String?,
  fromDate: json['fromDate'] == null
      ? null
      : DateTime.parse(json['fromDate'] as String),
  toDate: json['toDate'] == null
      ? null
      : DateTime.parse(json['toDate'] as String),
);

Map<String, dynamic> _$VisitorRunningScheduleDataToJson(
  VisitorRunningScheduleData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'site': instance.site,
  'fromDate': instance.fromDate?.toIso8601String(),
  'toDate': instance.toDate?.toIso8601String(),
};
