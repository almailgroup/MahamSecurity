import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'schedule_response.g.dart';

@JsonSerializable()
class ScheduleResponseData extends Equatable {
  const ScheduleResponseData({
    this.id,
    this.companyId,
    this.shiftId,
    this.guardId,
    this.assigneeId,
    this.assigneeUserType,
    this.siteId,
    this.assignedBy,
    this.fromDate,
    this.toDate,
    this.isCancel,
    this.isDeleted,
    this.instructions,
    this.createdAt,
    this.updatedAt,
    this.v,
    this.guard,
    this.site,
    this.shift,
    this.moduleType,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? companyId;
  final String? shiftId;
  final String? guardId;
  final String? assigneeId;
  final int? assigneeUserType;
  final String? siteId;
  final String? assignedBy;
  final String? moduleType;
  final DateTime? fromDate;
  final DateTime? toDate;
  final int? isCancel;
  final int? isDeleted;
  final List<InstructionResponse>? instructions;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  @JsonKey(name: '__v')
  final int? v;
  final Guard? guard;
  final Guard? site;
  final Shift? shift;

  factory ScheduleResponseData.fromJson(Map<String, dynamic> json) => _$ScheduleResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$ScheduleResponseDataToJson(this);

  @override
  List<Object?> get props => [
    id,
    companyId,
    shiftId,
    guardId,
    assigneeId,
    assigneeUserType,
    siteId,
    assignedBy,
    fromDate,
    toDate,
    isCancel,
    isDeleted,
    instructions,
    createdAt,
    updatedAt,
    v,
    guard,
    site,
    shift,
    moduleType,
  ];

  ScheduleResponseData copyWith({
    String? id,
    String? companyId,
    String? shiftId,
    String? guardId,
    String? assigneeId,
    int? assigneeUserType,
    String? siteId,
    String? assignedBy,
    String? moduleType,
    DateTime? fromDate,
    DateTime? toDate,
    int? isCancel,
    int? isDeleted,
    List<InstructionResponse>? instructions,
    DateTime? createdAt,
    DateTime? updatedAt,
    int? v,
    Guard? guard,
    Guard? site,
    Shift? shift,
  }) {
    return ScheduleResponseData(
      id: id ?? this.id,
      companyId: companyId ?? this.companyId,
      shiftId: shiftId ?? this.shiftId,
      guardId: guardId ?? this.guardId,
      assigneeId: assigneeId ?? this.assigneeId,
      assigneeUserType: assigneeUserType ?? this.assigneeUserType,
      siteId: siteId ?? this.siteId,
      assignedBy: assignedBy ?? this.assignedBy,
      moduleType: moduleType ?? this.moduleType,
      fromDate: fromDate ?? this.fromDate,
      toDate: toDate ?? this.toDate,
      isCancel: isCancel ?? this.isCancel,
      isDeleted: isDeleted ?? this.isDeleted,
      instructions: instructions ?? this.instructions,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      v: v ?? this.v,
      guard: guard ?? this.guard,
      site: site ?? this.site,
      shift: shift ?? this.shift,
    );
  }
}

@JsonSerializable()
class Guard extends Equatable {
  const Guard({this.id, this.name, this.email, this.mobile, this.profileImage, this.isActive, this.isDeleted});

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? profileImage;
  final int? isActive;
  final int? isDeleted;

  factory Guard.fromJson(Map<String, dynamic> json) => _$GuardFromJson(json);

  Map<String, dynamic> toJson() => _$GuardToJson(this);

  @override
  List<Object?> get props => [id, name, email, mobile, profileImage, isActive, isDeleted];

  Guard copyWith({
    String? id,
    String? name,
    String? email,
    String? mobile,
    String? profileImage,
    int? isActive,
    int? isDeleted,
  }) {
    return Guard(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      profileImage: profileImage ?? this.profileImage,
      isActive: isActive ?? this.isActive,
      isDeleted: isDeleted ?? this.isDeleted,
    );
  }
}

@JsonSerializable()
class Shift extends Equatable {
  const Shift({
    required this.id,
    required this.shiftName,
    required this.startTime,
    required this.endTime,
    this.isActive,
    this.isDeleted,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? shiftName;
  final String? startTime;
  final String? endTime;
  final int? isActive;
  final int? isDeleted;

  factory Shift.fromJson(Map<String, dynamic> json) => _$ShiftFromJson(json);

  Map<String, dynamic> toJson() => _$ShiftToJson(this);

  @override
  List<Object?> get props => [id, shiftName, startTime, endTime, isActive, isDeleted];

  Shift copyWith({String? id, String? shiftName, String? startTime, String? endTime, int? isActive, int? isDeleted}) {
    return Shift(
      id: id ?? this.id,
      shiftName: shiftName ?? this.shiftName,
      startTime: startTime ?? this.startTime,
      endTime: endTime ?? this.endTime,
      isActive: isActive ?? this.isActive,
      isDeleted: isDeleted ?? this.isDeleted,
    );
  }
}

@JsonSerializable()
class ActiveScheduleResponse extends Equatable {
  final String? scheduleId;
  final String? label;
  final DateTime? fromDate;
  final DateTime? toDate;
  final Shift? shift;

  const ActiveScheduleResponse({this.scheduleId, this.label, this.fromDate, this.toDate, this.shift});

  @override
  List<Object?> get props => [scheduleId, label, fromDate, toDate, shift];

  factory ActiveScheduleResponse.fromJson(Map<String, dynamic> json) => _$ActiveScheduleResponseFromJson(json);

  Map<String, dynamic> toJson() => _$ActiveScheduleResponseToJson(this);
}
