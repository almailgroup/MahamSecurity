import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'employee_availability_response.g.dart';

@JsonSerializable()
class EmployeeAvailabilityResponse extends Equatable {
  const EmployeeAvailabilityResponse({
    this.guardId,
    this.guardName,
    this.siteName,
    this.siteId,
    this.scheduleFrom,
    this.scheduleTo,
    this.daysLeft,
    this.status,
    this.hasUpcomingScheduleGap,
    this.gapFreeDays,
  });

  final String? guardId;
  final String? guardName;
  final String? siteName;
  final String? siteId;
  final DateTime? scheduleFrom;
  final DateTime? scheduleTo;
  final int? daysLeft;
  final String? status;
  final bool? hasUpcomingScheduleGap;
  final int? gapFreeDays;


  factory EmployeeAvailabilityResponse.fromJson(Map<String, dynamic> json) =>
      _$EmployeeAvailabilityResponseFromJson(json);

  Map<String, dynamic> toJson() => _$EmployeeAvailabilityResponseToJson(this);

  @override
  List<Object?> get props => [
        guardId,
        guardName,
        siteName,
        siteId,
        scheduleFrom,
        scheduleTo,
        daysLeft,
        status,
        hasUpcomingScheduleGap,
        gapFreeDays,
      ];
}
