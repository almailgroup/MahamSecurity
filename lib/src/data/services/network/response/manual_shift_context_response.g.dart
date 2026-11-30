// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'manual_shift_context_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ManualShiftContextData _$ManualShiftContextDataFromJson(
  Map<String, dynamic> json,
) => ManualShiftContextData(
  shiftContext: json['shiftContext'] == null
      ? null
      : ShiftContextData.fromJson(json['shiftContext'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ManualShiftContextDataToJson(
  ManualShiftContextData instance,
) => <String, dynamic>{'shiftContext': ?instance.shiftContext};

ShiftContextData _$ShiftContextDataFromJson(Map<String, dynamic> json) =>
    ShiftContextData(
      guardId: json['guardId'] as String?,
      guardName: json['guardName'] as String?,
      shiftDate: json['shiftDate'] as String?,
      shiftName: json['shiftName'] as String?,
      schedulingId: json['schedulingId'] as String?,
      dayRequests: (json['dayRequests'] as List<dynamic>?)
          ?.map(
            (e) =>
                ManualEntryExistingAction.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
      displayableExistingActions:
          (json['displayableExistingActions'] as List<dynamic>?)
              ?.map(
                (e) => ManualEntryExistingAction.fromJson(
                  e as Map<String, dynamic>,
                ),
              )
              .toList(),
    );

Map<String, dynamic> _$ShiftContextDataToJson(ShiftContextData instance) =>
    <String, dynamic>{
      'guardId': ?instance.guardId,
      'guardName': ?instance.guardName,
      'shiftDate': ?instance.shiftDate,
      'shiftName': ?instance.shiftName,
      'schedulingId': ?instance.schedulingId,
      'dayRequests': ?instance.dayRequests,
      'displayableExistingActions': ?instance.displayableExistingActions,
    };

ManualEntryExistingAction _$ManualEntryExistingActionFromJson(
  Map<String, dynamic> json,
) => ManualEntryExistingAction(
  requestId: json['requestId'] as String?,
  requestLabel: json['requestLabel'] as String?,
  requestNumber: (json['requestNumber'] as num?)?.toInt(),
  actionType: (json['actionType'] as num?)?.toInt(),
  actionLabel: json['actionLabel'] as String?,
  status: (json['status'] as num?)?.toInt(),
  displayStatus: (json['displayStatus'] as num?)?.toInt(),
  checkInTime: json['checkInTime'] as String?,
  checkOutTime: json['checkOutTime'] as String?,
  penaltyAmount: json['penaltyAmount'] as num?,
  createdAt: json['createdAt'] as String?,
  performedByName: json['performedByName'] as String?,
  performedAt: json['performedAt'] as String?,
  supersededByRequestId: json['supersededByRequestId'] as String?,
  supersededByRequestNumber: (json['supersededByRequestNumber'] as num?)
      ?.toInt(),
  supersededByRequestLabel: json['supersededByRequestLabel'] as String?,
);

Map<String, dynamic> _$ManualEntryExistingActionToJson(
  ManualEntryExistingAction instance,
) => <String, dynamic>{
  'requestId': ?instance.requestId,
  'requestLabel': ?instance.requestLabel,
  'requestNumber': ?instance.requestNumber,
  'actionType': ?instance.actionType,
  'actionLabel': ?instance.actionLabel,
  'status': ?instance.status,
  'displayStatus': ?instance.displayStatus,
  'checkInTime': ?instance.checkInTime,
  'checkOutTime': ?instance.checkOutTime,
  'penaltyAmount': ?instance.penaltyAmount,
  'createdAt': ?instance.createdAt,
  'performedByName': ?instance.performedByName,
  'performedAt': ?instance.performedAt,
  'supersededByRequestId': ?instance.supersededByRequestId,
  'supersededByRequestNumber': ?instance.supersededByRequestNumber,
  'supersededByRequestLabel': ?instance.supersededByRequestLabel,
};
