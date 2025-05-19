import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/core.dart';

part 'attendance_model.g.dart';

@JsonSerializable()
final class AttendanceModel extends BaseEntity {
  const AttendanceModel({
    required super.id,
    required this.dateTime,
    required this.location,
    required this.duration,
    required this.clockIn,
    required this.clockOut,
  });

  factory AttendanceModel.fromJson(Map<String, dynamic> json) => _$AttendanceModelFromJson(json);

  final DateTime dateTime;
  final DateTime clockIn;
  final DateTime clockOut;
  final String location;
  final String duration;

  @override
  List<Object?> get props => [id, location, duration, dateTime, clockIn, clockOut];

  Map<String, dynamic> toJson() => _$AttendanceModelToJson(this);
}
