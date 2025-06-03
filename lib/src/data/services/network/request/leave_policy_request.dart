import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'leave_policy_request.g.dart';

@JsonSerializable(includeIfNull: false)
class LeavePolicyRequest extends Equatable {
  const LeavePolicyRequest({required this.leaveType, this.description});

  factory LeavePolicyRequest.fromJson(Map<String, dynamic> json) => _$LeavePolicyRequestFromJson(json);

  final int leaveType;
  final String? description;

  @override
  List<Object?> get props => [leaveType, description];

  Map<String, dynamic> toJson() => _$LeavePolicyRequestToJson(this);
}
