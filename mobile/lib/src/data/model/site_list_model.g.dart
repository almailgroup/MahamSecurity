// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'site_list_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SiteData _$SiteDataFromJson(Map<String, dynamic> json) => SiteData(
  id: json['_id'] as String,
  name: json['name'] as String?,
  mobile: json['mobile'] as String?,
  email: json['email'] as String?,
  profileImage: json['profileImage'] as String?,
  expiryDate: json['expiryDate'] as String?,
  isActive: (json['isActive'] as num?)?.toInt(),
  address: json['address'] == null
      ? null
      : Address.fromJson(json['address'] as Map<String, dynamic>),
  location: json['location'] == null
      ? null
      : Location.fromJson(json['location'] as Map<String, dynamic>),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
  allowedRadius: (json['allowedRadius'] as num?)?.toDouble(),
  qrKey: json['qrKey'] as String?,
);

Map<String, dynamic> _$SiteDataToJson(SiteData instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'mobile': instance.mobile,
  'email': instance.email,
  'profileImage': instance.profileImage,
  'expiryDate': instance.expiryDate,
  'isActive': instance.isActive,
  'address': instance.address,
  'location': instance.location,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'isDeleted': instance.isDeleted,
  'allowedRadius': instance.allowedRadius,
  'qrKey': instance.qrKey,
};

RegenerateSiteQrData _$RegenerateSiteQrDataFromJson(
  Map<String, dynamic> json,
) => RegenerateSiteQrData(
  qrKey: json['qrKey'] as String?,
  siteId: json['siteId'] as String?,
  generatedAt: json['generatedAt'] as String?,
  generatedBy: json['generatedBy'] as String?,
);

Map<String, dynamic> _$RegenerateSiteQrDataToJson(
  RegenerateSiteQrData instance,
) => <String, dynamic>{
  'qrKey': instance.qrKey,
  'siteId': instance.siteId,
  'generatedAt': instance.generatedAt,
  'generatedBy': instance.generatedBy,
};
