import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';

part 'penalty_request.g.dart';

@JsonSerializable(includeIfNull: false)
class CreatePenaltyRequest extends Equatable {
  const CreatePenaltyRequest({
    required this.guardId,
    required this.comments,
    required this.penaltyAmount,
    required this.penaltyOptionId,
    this.latitude,
    this.longitude,
    this.date,
    this.siteId,
    this.assigneeUserType,
    this.scheduledTaskId,
    this.attachments,
  });

  final String guardId;
  final String comments;
  final num penaltyAmount;
  final String penaltyOptionId;
  final double? latitude;
  final double? longitude;
  final String? date;
  final String? siteId;
  final int? assigneeUserType;
  final String? scheduledTaskId;
  final List<UploadFileResponse>? attachments;

  factory CreatePenaltyRequest.fromJson(Map<String, dynamic> json) => _$CreatePenaltyRequestFromJson(json);

  Map<String, dynamic> toJson() => _$CreatePenaltyRequestToJson(this);

  @override
  List<Object?> get props => [
    guardId,
    comments,
    penaltyAmount,
    penaltyOptionId,
    latitude,
    longitude,
    date,
    siteId,
    assigneeUserType,
    scheduledTaskId,
    attachments,
  ];
}

@JsonSerializable(includeIfNull: false)
class ReviewPenaltyRequest extends Equatable {
  const ReviewPenaltyRequest({
    required this.status,
    this.companyPenaltyAmount,
    this.rejectReason,
  });

  final int status;
  final num? companyPenaltyAmount;
  final String? rejectReason;

  factory ReviewPenaltyRequest.fromJson(Map<String, dynamic> json) => _$ReviewPenaltyRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ReviewPenaltyRequestToJson(this);

  @override
  List<Object?> get props => [status, companyPenaltyAmount, rejectReason];
}

@JsonSerializable(includeIfNull: false)
class RevokePenaltyRequest extends Equatable {
  const RevokePenaltyRequest({
    required this.revokeReason,
    this.attendanceAction,
  });

  final String revokeReason;

  /// `approve` or `keep_previous`. Required when the penalty is a day-final attendance action.
  final String? attendanceAction;

  factory RevokePenaltyRequest.fromJson(Map<String, dynamic> json) => _$RevokePenaltyRequestFromJson(json);

  Map<String, dynamic> toJson() => _$RevokePenaltyRequestToJson(this);

  @override
  List<Object?> get props => [revokeReason, attendanceAction];
}

@JsonSerializable(includeIfNull: false)
class RevokeTaskPenaltyRequest extends Equatable {
  const RevokeTaskPenaltyRequest({
    required this.scheduledTaskId,
    required this.revokeReason,
  });

  final String scheduledTaskId;
  final String revokeReason;

  factory RevokeTaskPenaltyRequest.fromJson(Map<String, dynamic> json) => _$RevokeTaskPenaltyRequestFromJson(json);

  Map<String, dynamic> toJson() => _$RevokeTaskPenaltyRequestToJson(this);

  @override
  List<Object?> get props => [scheduledTaskId, revokeReason];
}
