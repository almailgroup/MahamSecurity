import 'package:json_annotation/json_annotation.dart';

part 'leave_policy_response.g.dart';

@JsonSerializable()
class LeavePolicyResponseData {
  LeavePolicyResponseData({
    this.description,
  });

  final String? description;

  factory LeavePolicyResponseData.fromJson(Map<String, dynamic> json) => _$LeavePolicyResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeavePolicyResponseDataToJson(this);

}