// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visitor_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitorModel _$VisitorModelFromJson(Map<String, dynamic> json) => VisitorModel(
  data: (json['data'] as List<dynamic>?)
      ?.map((e) => VisitorData.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$VisitorModelToJson(VisitorModel instance) =>
    <String, dynamic>{'data': instance.data};

VisitorVehicle _$VisitorVehicleFromJson(Map<String, dynamic> json) =>
    VisitorVehicle(
      id: json['_id'] as String?,
      vehicleNo: json['vehicleNo'] as String?,
      vehicleImage: json['vehicleImage'],
    );

Map<String, dynamic> _$VisitorVehicleToJson(VisitorVehicle instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'vehicleNo': instance.vehicleNo,
      'vehicleImage': instance.vehicleImage,
    };

VisitorData _$VisitorDataFromJson(Map<String, dynamic> json) => VisitorData(
  id: json['_id'] as String,
  guard: json['guard'] == null
      ? null
      : Guard.fromJson(json['guard'] as Map<String, dynamic>),
  site: json['site'] == null
      ? null
      : Guard.fromJson(json['site'] as Map<String, dynamic>),
  name: json['name'] as String?,
  mobile: json['mobile'] as String?,
  checkIn: json['checkIn'] == null
      ? null
      : DateTime.parse(json['checkIn'] as String),
  checkOut: json['checkOut'] == null
      ? null
      : DateTime.parse(json['checkOut'] as String),
  vehicleNo: json['vehicleNo'] as String?,
  purpose: (json['purpose'] as num?)?.toInt(),
  reason: json['reason'] as String?,
  notes: json['notes'] as String?,
  civilId: json['civilId'] as String?,
  passportNumber: json['passportNumber'] as String?,
  email: json['email'] as String?,
  documentImage: json['documentImage'],
  vehicles: (json['vehicles'] as List<dynamic>?)
      ?.map((e) => VisitorVehicle.fromJson(e as Map<String, dynamic>))
      .toList(),
  visitorPassId: json['visitorPassId'] as String?,
  passportImages: (json['passportImages'] as List<dynamic>?)
      ?.map((e) => VisitorFileData.fromJson(e as Map<String, dynamic>))
      .toList(),
  civilIdImages: (json['civilIdImages'] as List<dynamic>?)
      ?.map((e) => VisitorFileData.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$VisitorDataToJson(VisitorData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'guard': instance.guard,
      'site': instance.site,
      'name': instance.name,
      'mobile': instance.mobile,
      'checkIn': instance.checkIn?.toIso8601String(),
      'checkOut': instance.checkOut?.toIso8601String(),
      'vehicleNo': instance.vehicleNo,
      'purpose': instance.purpose,
      'reason': instance.reason,
      'notes': instance.notes,
      'civilId': instance.civilId,
      'passportNumber': instance.passportNumber,
      'email': instance.email,
      'documentImage': instance.documentImage,
      'vehicles': instance.vehicles,
      'visitorPassId': instance.visitorPassId,
      'passportImages': instance.passportImages,
      'civilIdImages': instance.civilIdImages,
    };

Guard _$GuardFromJson(Map<String, dynamic> json) => Guard(
  id: json['id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  mobile: json['mobile'] as String?,
  profileImage: json['profileImage'] as String?,
);

Map<String, dynamic> _$GuardToJson(Guard instance) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'mobile': instance.mobile,
  'profileImage': instance.profileImage,
};
