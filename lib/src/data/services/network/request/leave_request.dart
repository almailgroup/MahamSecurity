import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'leave_request.g.dart';

@JsonSerializable(includeIfNull: false)
class LeaveRequest extends Equatable {
  const LeaveRequest({required this.leaveType, this.description});

  factory LeaveRequest.fromJson(Map<String, dynamic> json) => _$LeaveRequestFromJson(json);

  final int leaveType;
  final String? description;

  @override
  List<Object?> get props => [leaveType, description];

  Map<String, dynamic> toJson() => _$LeaveRequestToJson(this);
}
