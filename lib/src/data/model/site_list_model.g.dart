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
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
  allowedRadius: (json['allowedRadius'] as num?)?.toDouble(),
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
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'isDeleted': instance.isDeleted,
  'allowedRadius': instance.allowedRadius,
};
