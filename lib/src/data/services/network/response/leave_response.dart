import 'package:json_annotation/json_annotation.dart';

part 'leave_response.g.dart';

@JsonSerializable()
class LeaveResponseData {
  LeaveResponseData({
    this.description,
  });

  final String? description;

  factory LeaveResponseData.fromJson(Map<String, dynamic> json) => _$LeaveResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveResponseDataToJson(this);

}