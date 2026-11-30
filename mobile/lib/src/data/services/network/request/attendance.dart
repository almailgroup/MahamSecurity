import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'attendance.g.dart';

@JsonSerializable(includeIfNull: false)
class AttendanceRequest extends Equatable {
  final String? guardId;
  final String? schedulingId;
  final String? date;
  final String? checkInTime;
  final String? checkOutTime;
  final int? actionType;
  final num? penaltyAmount;
  final String? reason;
  final String? attendanceId;

  const AttendanceRequest({
    this.guardId,
    this.schedulingId,
    this.date,
    this.checkInTime,
    this.checkOutTime,
    this.actionType,
    this.penaltyAmount,
    this.reason,
    this.attendanceId,
  });

  @override
  List<Object?> get props => [
        guardId,
        schedulingId,
        date,
        checkInTime,
        checkOutTime,
        actionType,
        penaltyAmount,
        reason,
        attendanceId,
      ];

  factory AttendanceRequest.fromJson(Map<String, dynamic> json) => _$AttendanceRequestFromJson(json);

  Map<String, dynamic> toJson() => _$AttendanceRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class UpdateAttendanceRequest extends Equatable {
  final int? type;
  final String? attendanceId;
  final String? date;
  final String? time;

  const UpdateAttendanceRequest({this.type, this.attendanceId, this.date, this.time});

  @override
  List<Object?> get props => [];

  factory UpdateAttendanceRequest.fromJson(Map<String, dynamic> json) => _$UpdateAttendanceRequestFromJson(json);

  Map<String, dynamic> toJson() => _$UpdateAttendanceRequestToJson(this);
}
