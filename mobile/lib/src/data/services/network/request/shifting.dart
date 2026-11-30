import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/exceptions.dart';

part 'shifting.g.dart';

@JsonSerializable()
class DeleteShiftingRequest extends Equatable {
  const DeleteShiftingRequest({required this.shiftingId});

  factory DeleteShiftingRequest.fromJson(Map<String, dynamic> json) => _$DeleteShiftingRequestFromJson(json);

  final String shiftingId;

  @override
  List<Object?> get props => [shiftingId];

  Map<String, dynamic> toJson() => _$DeleteShiftingRequestToJson(this);
}

@JsonSerializable()
class ShiftingRequest extends Equatable {
  const ShiftingRequest({
    this.shiftingId,
    this.siteId,
    required this.shiftName,
    required this.startTime,
    required this.endTime,
  });

  final String? shiftingId;
  @JsonKey(name: 'siteManagementId')
  final String? siteId;
  final String? shiftName;
  final String? startTime;
  final String? endTime;

  @override
  List<Object?> get props => [siteId, shiftName, startTime, endTime, shiftingId];

  factory ShiftingRequest.fromJson(Map<String, dynamic> json) => _$ShiftingRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ShiftingRequestToJson(this);
}

final class RequestProcessingException extends BaseException {
  const RequestProcessingException({required this.message});

  final String message;

  @override
  String toString() {
    return 'RequestProcessingException { message: $message }';
  }
}
