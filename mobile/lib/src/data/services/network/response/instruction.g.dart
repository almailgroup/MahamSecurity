// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'instruction.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InstructionResponse _$InstructionResponseFromJson(Map<String, dynamic> json) =>
    InstructionResponse(
      id: json['_id'] as String,
      company: json['company'] as String?,
      title: json['title'] as String?,
      description: json['description'] as String?,
      site: json['site'] == null
          ? null
          : SiteInfo.fromJson(json['site'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$InstructionResponseToJson(
  InstructionResponse instance,
) => <String, dynamic>{
  '_id': instance.id,
  'company': instance.company,
  'title': instance.title,
  'description': instance.description,
  'site': instance.site,
};

SiteInfo _$SiteInfoFromJson(Map<String, dynamic> json) => SiteInfo(
  id: json['_id'] as String,
  name: json['name'] as String?,
  email: json['email'] as String?,
  mobile: json['mobile'] as String?,
  address: json['address'] == null
      ? null
      : Address.fromJson(json['address'] as Map<String, dynamic>),
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
  isActive: (json['isActive'] as num?)?.toInt(),
);

Map<String, dynamic> _$SiteInfoToJson(SiteInfo instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'mobile': instance.mobile,
  'address': instance.address,
  'isDeleted': instance.isDeleted,
  'isActive': instance.isActive,
};
