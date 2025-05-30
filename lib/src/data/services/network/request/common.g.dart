// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'common.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaginationRequest _$PaginationRequestFromJson(Map<String, dynamic> json) =>
    PaginationRequest(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
    );

Map<String, dynamic> _$PaginationRequestToJson(PaginationRequest instance) =>
    <String, dynamic>{
      'page': instance.page,
      'limit': instance.limit,
    };

CommonQueryParams _$CommonQueryParamsFromJson(Map<String, dynamic> json) =>
    CommonQueryParams(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
      search: json['search'] as String?,
      companyId: json['companyId'] as String?,
      siteId: json['siteId'] as String?,
      isActive: (json['isActive'] as num?)?.toInt(),
    );

Map<String, dynamic> _$CommonQueryParamsToJson(CommonQueryParams instance) =>
    <String, dynamic>{
      'page': instance.page,
      'limit': instance.limit,
      if (instance.search case final value?) 'search': value,
      if (instance.companyId case final value?) 'companyId': value,
      if (instance.siteId case final value?) 'siteId': value,
      if (instance.isActive case final value?) 'isActive': value,
    };
