import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'leave_setting.g.dart';

@JsonSerializable()
class LeaveSettingResponse extends Equatable {
  const LeaveSettingResponse({this.message, this.data});

  final String? message;
  final LeaveData? data;

  @override
  List<Object?> get props => [message, data];

  factory LeaveSettingResponse.fromJson(Map<String, dynamic> json) => _$LeaveSettingResponseFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveSettingResponseToJson(this);
}

@JsonSerializable()
class LeaveData extends Equatable {
  const LeaveData({this.annualPaidLeave, this.annualCompOffsLeave, this.annualFloaterLeave});

  final double? annualPaidLeave;
  final double? annualCompOffsLeave;
  final double? annualFloaterLeave;

  @override
  List<Object?> get props => [annualPaidLeave, annualCompOffsLeave, annualFloaterLeave];

  factory LeaveData.fromJson(Map<String, dynamic> json) => _$LeaveDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveDataToJson(this);
}
