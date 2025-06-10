import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';

part 'guard_shift_model.g.dart';

@JsonSerializable()
class GuardShiftModel {
  final List<GuardShiftData>? data;

  GuardShiftModel({this.data});

  factory GuardShiftModel.fromJson(Map<String, dynamic> json) => _$GuardShiftModelFromJson(json);

  Map<String, dynamic> toJson() => _$GuardShiftModelToJson(this);
}

@JsonSerializable()
class GuardShiftData {
  final String? id;
  final String? companyId;
  final String? shiftId;
  final String? guardId;
  final String? siteId;
  final String? assignedBy;
  final DateTime? fromDate;
  final DateTime? toDate;
  final int? isCancel;
  final int? isDeleted;
  final List<InstructionsData>? instructions;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final int? v;
  final GuardData? site;
  final GuardData? guard;
  final Shift? shift;

  GuardShiftData({
    this.id,
    this.companyId,
    this.shiftId,
    this.guardId,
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
    this.site,
    this.guard,
    this.shift,
  });

  factory GuardShiftData.fromJson(Map<String, dynamic> json) => _$GuardShiftDataFromJson(json);

  Map<String, dynamic> toJson() => _$GuardShiftDataToJson(this);
}

@JsonSerializable()
class Shift {
  final String? id;
  final String? shiftName;
  final String? startTime;
  final String? endTime;

  Shift({this.id, this.shiftName, this.startTime, this.endTime});

  factory Shift.fromJson(Map<String, dynamic> json) => _$ShiftFromJson(json);

  Map<String, dynamic> toJson() => _$ShiftToJson(this);
}

@JsonSerializable()
class InstructionsData {
  final String? id;
  final String? title;
  final String? description;

  InstructionsData({this.id, this.title, this.description});

  factory InstructionsData.fromJson(Map<String, dynamic> json) => _$InstructionsDataFromJson(json);

  Map<String, dynamic> toJson() => _$InstructionsDataToJson(this);
}
