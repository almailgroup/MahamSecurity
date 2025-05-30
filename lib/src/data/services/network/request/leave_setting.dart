import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'leave_setting.g.dart';

@JsonSerializable()
class LeaveSettingRequest extends Equatable {
  const LeaveSettingRequest({this.annualPaidLeave, this.annualCompOffsLeave, this.annualFloaterLeave});

  final double? annualPaidLeave;
  final double? annualCompOffsLeave;
  final double? annualFloaterLeave;

  @override
  List<Object?> get props => [annualPaidLeave, annualCompOffsLeave, annualFloaterLeave];

  factory LeaveSettingRequest.fromJson(Map<String, dynamic> json) => _$LeaveSettingRequestFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveSettingRequestToJson(this);
}
