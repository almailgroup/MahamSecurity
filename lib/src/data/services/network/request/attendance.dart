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

  const AttendanceRequest({this.guardId, this.schedulingId, this.date, this.checkInTime, this.checkOutTime});

  @override
  List<Object?> get props => [];

  factory AttendanceRequest.fromJson(Map<String, dynamic> json) => _$AttendanceRequestFromJson(json);

  Map<String, dynamic> toJson() => _$AttendanceRequestToJson(this);
}
