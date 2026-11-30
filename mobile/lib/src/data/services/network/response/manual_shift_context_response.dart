import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'manual_shift_context_response.g.dart';

@JsonSerializable(includeIfNull: false)
class ManualShiftContextData extends Equatable {
  final ShiftContextData? shiftContext;

  const ManualShiftContextData({this.shiftContext});

  @override
  List<Object?> get props => [shiftContext];

  factory ManualShiftContextData.fromJson(Map<String, dynamic> json) => _$ManualShiftContextDataFromJson(json);
}

@JsonSerializable(includeIfNull: false)
class ShiftContextData extends Equatable {
  final String? guardId;
  final String? guardName;
  final String? shiftDate;
  final String? shiftName;
  final String? schedulingId;
  final List<ManualEntryExistingAction>? dayRequests;
  final List<ManualEntryExistingAction>? displayableExistingActions;

  const ShiftContextData({
    this.guardId,
    this.guardName,
    this.shiftDate,
    this.shiftName,
    this.schedulingId,
    this.dayRequests,
    this.displayableExistingActions,
  });

  @override
  List<Object?> get props => [
    guardId,
    guardName,
    shiftDate,
    shiftName,
    schedulingId,
    dayRequests,
    displayableExistingActions,
  ];

  factory ShiftContextData.fromJson(Map<String, dynamic> json) => _$ShiftContextDataFromJson(json);
}

@JsonSerializable(includeIfNull: false)
class ManualEntryExistingAction extends Equatable {
  final String? requestId;
  final String? requestLabel;
  final int? requestNumber;
  final int? actionType;
  final String? actionLabel;
  final int? status;
  final int? displayStatus;
  final String? checkInTime;
  final String? checkOutTime;
  final num? penaltyAmount;
  final String? createdAt;
  final String? performedByName;
  final String? performedAt;
  final String? supersededByRequestId;
  final int? supersededByRequestNumber;
  final String? supersededByRequestLabel;

  const ManualEntryExistingAction({
    this.requestId,
    this.requestLabel,
    this.requestNumber,
    this.actionType,
    this.actionLabel,
    this.status,
    this.displayStatus,
    this.checkInTime,
    this.checkOutTime,
    this.penaltyAmount,
    this.createdAt,
    this.performedByName,
    this.performedAt,
    this.supersededByRequestId,
    this.supersededByRequestNumber,
    this.supersededByRequestLabel,
  });

  @override
  List<Object?> get props => [
    requestId,
    requestLabel,
    requestNumber,
    actionType,
    actionLabel,
    status,
    displayStatus,
    checkInTime,
    checkOutTime,
    penaltyAmount,
    createdAt,
    performedByName,
    performedAt,
    supersededByRequestId,
    supersededByRequestNumber,
    supersededByRequestLabel,
  ];

  factory ManualEntryExistingAction.fromJson(Map<String, dynamic> json) => _$ManualEntryExistingActionFromJson(json);
}
