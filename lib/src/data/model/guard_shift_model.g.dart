// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard_shift_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GuardShiftModel _$GuardShiftModelFromJson(Map<String, dynamic> json) =>
    GuardShiftModel(
      data: (json['data'] as List<dynamic>?)
          ?.map((e) => GuardShiftData.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$GuardShiftModelToJson(GuardShiftModel instance) =>
    <String, dynamic>{
      'data': instance.data,
    };

GuardShiftData _$GuardShiftDataFromJson(Map<String, dynamic> json) =>
    GuardShiftData(
      id: json['id'] as String?,
      companyId: json['companyId'] as String?,
      shiftId: json['shiftId'] as String?,
      guardId: json['guardId'] as String?,
      siteId: json['siteId'] as String?,
      assignedBy: json['assignedBy'] as String?,
      fromDate: json['fromDate'] == null
          ? null
          : DateTime.parse(json['fromDate'] as String),
      toDate: json['toDate'] == null
          ? null
          : DateTime.parse(json['toDate'] as String),
      isCancel: (json['isCancel'] as num?)?.toInt(),
      isDeleted: (json['isDeleted'] as num?)?.toInt(),
      instructions: (json['instructions'] as List<dynamic>?)
          ?.map((e) => InstructionsData.fromJson(e as Map<String, dynamic>))
          .toList(),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      v: (json['v'] as num?)?.toInt(),
      site: json['site'] == null
          ? null
          : Sites.fromJson(json['site'] as Map<String, dynamic>),
      guard: json['guard'] == null
          ? null
          : GuardData.fromJson(json['guard'] as Map<String, dynamic>),
      shift: json['shift'] == null
          ? null
          : Shift.fromJson(json['shift'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$GuardShiftDataToJson(GuardShiftData instance) =>
    <String, dynamic>{
      'id': instance.id,
      'companyId': instance.companyId,
      'shiftId': instance.shiftId,
      'guardId': instance.guardId,
      'siteId': instance.siteId,
      'assignedBy': instance.assignedBy,
      'fromDate': instance.fromDate?.toIso8601String(),
      'toDate': instance.toDate?.toIso8601String(),
      'isCancel': instance.isCancel,
      'isDeleted': instance.isDeleted,
      'instructions': instance.instructions,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'v': instance.v,
      'site': instance.site,
      'guard': instance.guard,
      'shift': instance.shift,
    };

Shift _$ShiftFromJson(Map<String, dynamic> json) => Shift(
      id: json['id'] as String?,
      shiftName: json['shiftName'] as String?,
      startTime: json['startTime'] as String?,
      endTime: json['endTime'] as String?,
    );

Map<String, dynamic> _$ShiftToJson(Shift instance) => <String, dynamic>{
      'id': instance.id,
      'shiftName': instance.shiftName,
      'startTime': instance.startTime,
      'endTime': instance.endTime,
    };

InstructionsData _$InstructionsDataFromJson(Map<String, dynamic> json) =>
    InstructionsData(
      id: json['id'] as String?,
      title: json['title'] as String?,
      description: json['description'] as String?,
    );

Map<String, dynamic> _$InstructionsDataToJson(InstructionsData instance) =>
    <String, dynamic>{
      'id': instance.id,
      'title': instance.title,
      'description': instance.description,
    };

Sites _$SitesFromJson(Map<String, dynamic> json) => Sites(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      location: json['location'] == null
          ? null
          : Locations.fromJson(json['location'] as Map<String, dynamic>),
      profileImage: json['profileImage'] as String?,
      address: json['address'] == null
          ? null
          : AddressModel.fromJson(json['address'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$SitesToJson(Sites instance) => <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'mobile': instance.mobile,
      'profileImage': instance.profileImage,
      'location': instance.location,
      'address': instance.address,
    };

Locations _$LocationsFromJson(Map<String, dynamic> json) => Locations(
      type: json['type'] as String?,
      coordinates: (json['coordinates'] as List<dynamic>?)
          ?.map((e) => (e as num).toDouble())
          .toList(),
    );

Map<String, dynamic> _$LocationsToJson(Locations instance) => <String, dynamic>{
      'type': instance.type,
      'coordinates': instance.coordinates,
    };
