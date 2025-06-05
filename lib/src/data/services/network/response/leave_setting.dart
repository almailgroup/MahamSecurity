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
class LeaveData {
  LeaveData({
    this.allowed,
    this.remaining,
    this.useingLeave,
    this.annualPaidLeave,
    this.annualCompOffsLeave,
    this.annualFloaterLeave,
  });

  final LeaveDataMetaData? allowed;
  final LeaveDataMetaData? remaining;
  final LeaveDataMetaData? useingLeave;
  final double? annualPaidLeave;
  final double? annualCompOffsLeave;
  final double? annualFloaterLeave;

  factory LeaveData.fromJson(Map<String, dynamic> json) => _$LeaveDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveDataToJson(this);
}

@JsonSerializable()
class LeaveDataMetaData {
  LeaveDataMetaData({
    required this.annualPaidLeave,
    required this.annualUnpaidLeave,
    required this.annualCompOffsLeave,
    required this.annualFloaterLeave,
  });

  final double? annualPaidLeave;
  final double? annualUnpaidLeave;
  final int? annualCompOffsLeave;
  final int? annualFloaterLeave;

  factory LeaveDataMetaData.fromJson(Map<String, dynamic> json) => _$LeaveDataMetaDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveDataMetaDataToJson(this);
}
