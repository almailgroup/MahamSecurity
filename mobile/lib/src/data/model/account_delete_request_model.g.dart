// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_delete_request_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountDeleteRequestModel _$AccountDeleteRequestModelFromJson(
  Map<String, dynamic> json,
) => AccountDeleteRequestModel(
  id: json['_id'] as String?,
  userId: json['userId'] as String?,
  name: json['name'] as String?,
  requesterUserType: (json['requesterUserType'] as num?)?.toInt(),
  siteId: json['siteId'] as String?,
  siteName: json['siteName'] as String?,
  status: (json['status'] as num?)?.toInt(),
  companyStatus: (json['companyStatus'] as num?)?.toInt(),
  siteStatus: (json['siteStatus'] as num?)?.toInt(),
  companyRejectReason: json['companyRejectReason'] as String?,
  siteRejectReason: json['siteRejectReason'] as String?,
  accountDeleteReason: json['accountDeleteReason'] as String?,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
);

Map<String, dynamic> _$AccountDeleteRequestModelToJson(
  AccountDeleteRequestModel instance,
) => <String, dynamic>{
  '_id': instance.id,
  'userId': instance.userId,
  'name': instance.name,
  'requesterUserType': instance.requesterUserType,
  'siteId': instance.siteId,
  'siteName': instance.siteName,
  'status': instance.status,
  'companyStatus': instance.companyStatus,
  'siteStatus': instance.siteStatus,
  'companyRejectReason': instance.companyRejectReason,
  'siteRejectReason': instance.siteRejectReason,
  'accountDeleteReason': instance.accountDeleteReason,
  'createdAt': instance.createdAt?.toIso8601String(),
};
