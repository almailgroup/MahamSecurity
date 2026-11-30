// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleResponseData _$ScheduleResponseDataFromJson(
  Map<String, dynamic> json,
) => ScheduleResponseData(
  id: json['_id'] as String?,
  companyId: json['companyId'] as String?,
  shiftId: json['shiftId'] as String?,
  guardId: json['guardId'] as String?,
  assigneeId: json['assigneeId'] as String?,
  assigneeUserType: (json['assigneeUserType'] as num?)?.toInt(),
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
      ?.map((e) => InstructionResponse.fromJson(e as Map<String, dynamic>))
      .toList(),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  v: (json['__v'] as num?)?.toInt(),
  guard: json['guard'] == null
      ? null
      : Guard.fromJson(json['guard'] as Map<String, dynamic>),
  site: json['site'] == null
      ? null
      : Guard.fromJson(json['site'] as Map<String, dynamic>),
  shift: json['shift'] == null
      ? null
      : Shift.fromJson(json['shift'] as Map<String, dynamic>),
  moduleType: json['moduleType'] as String?,
);

Map<String, dynamic> _$ScheduleResponseDataToJson(
  ScheduleResponseData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'companyId': instance.companyId,
  'shiftId': instance.shiftId,
  'guardId': instance.guardId,
  'assigneeId': instance.assigneeId,
  'assigneeUserType': instance.assigneeUserType,
  'siteId': instance.siteId,
  'assignedBy': instance.assignedBy,
  'moduleType': instance.moduleType,
  'fromDate': instance.fromDate?.toIso8601String(),
  'toDate': instance.toDate?.toIso8601String(),
  'isCancel': instance.isCancel,
  'isDeleted': instance.isDeleted,
  'instructions': instance.instructions,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  '__v': instance.v,
  'guard': instance.guard,
  'site': instance.site,
  'shift': instance.shift,
};

Guard _$GuardFromJson(Map<String, dynamic> json) => Guard(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  mobile: json['mobile'] as String?,
  profileImage: json['profileImage'] as String?,
  isActive: (json['isActive'] as num?)?.toInt(),
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
);

Map<String, dynamic> _$GuardToJson(Guard instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'mobile': instance.mobile,
  'profileImage': instance.profileImage,
  'isActive': instance.isActive,
  'isDeleted': instance.isDeleted,
};

Shift _$ShiftFromJson(Map<String, dynamic> json) => Shift(
  id: json['_id'] as String?,
  shiftName: json['shiftName'] as String?,
  startTime: json['startTime'] as String?,
  endTime: json['endTime'] as String?,
  isActive: (json['isActive'] as num?)?.toInt(),
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
);

Map<String, dynamic> _$ShiftToJson(Shift instance) => <String, dynamic>{
  '_id': instance.id,
  'shiftName': instance.shiftName,
  'startTime': instance.startTime,
  'endTime': instance.endTime,
  'isActive': instance.isActive,
  'isDeleted': instance.isDeleted,
};

ActiveScheduleResponse _$ActiveScheduleResponseFromJson(
  Map<String, dynamic> json,
) => ActiveScheduleResponse(
  scheduleId: json['scheduleId'] as String?,
  label: json['label'] as String?,
  fromDate: json['fromDate'] == null
      ? null
      : DateTime.parse(json['fromDate'] as String),
  toDate: json['toDate'] == null
      ? null
      : DateTime.parse(json['toDate'] as String),
  shift: json['shift'] == null
      ? null
      : Shift.fromJson(json['shift'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ActiveScheduleResponseToJson(
  ActiveScheduleResponse instance,
) => <String, dynamic>{
  'scheduleId': instance.scheduleId,
  'label': instance.label,
  'fromDate': instance.fromDate?.toIso8601String(),
  'toDate': instance.toDate?.toIso8601String(),
  'shift': instance.shift,
};
