// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dashboard_data_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DashboardDataModel _$DashboardDataModelFromJson(Map<String, dynamic> json) =>
    DashboardDataModel(
      sites: json['sites'] == null
          ? null
          : SitesDetails.fromJson(json['sites'] as Map<String, dynamic>),
      guard: json['guard'] == null
          ? null
          : GuardDetails.fromJson(json['guard'] as Map<String, dynamic>),
      isCeoAssigned: json['isCeoAssigned'] as bool?,
    );

Map<String, dynamic> _$DashboardDataModelToJson(DashboardDataModel instance) =>
    <String, dynamic>{
      'sites': instance.sites,
      'guard': instance.guard,
      'isCeoAssigned': instance.isCeoAssigned,
    };

GuardDetails _$GuardDetailsFromJson(Map<String, dynamic> json) => GuardDetails(
  totalGuards: (json['totalGuards'] as num?)?.toInt(),
  todayGuards: (json['todayGuards'] as num?)?.toInt(),
);

Map<String, dynamic> _$GuardDetailsToJson(GuardDetails instance) =>
    <String, dynamic>{
      'totalGuards': instance.totalGuards,
      'todayGuards': instance.todayGuards,
    };

SitesDetails _$SitesDetailsFromJson(Map<String, dynamic> json) => SitesDetails(
  totalSites: (json['totalSites'] as num?)?.toInt(),
  todaySites: (json['todaySites'] as num?)?.toInt(),
);

Map<String, dynamic> _$SitesDetailsToJson(SitesDetails instance) =>
    <String, dynamic>{
      'totalSites': instance.totalSites,
      'todaySites': instance.todaySites,
    };
