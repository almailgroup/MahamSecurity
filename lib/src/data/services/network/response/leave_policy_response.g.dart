// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_policy_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeavePolicyResponseData _$LeavePolicyResponseDataFromJson(
  Map<String, dynamic> json,
) => LeavePolicyResponseData(description: json['description'] as String?);

Map<String, dynamic> _$LeavePolicyResponseDataToJson(
  LeavePolicyResponseData instance,
) => <String, dynamic>{'description': ?instance.description};

LeavePolicyData _$LeavePolicyDataFromJson(Map<String, dynamic> json) =>
    LeavePolicyData(
      id: json['_id'] as String,
      policyName: json['policyName'] as String,
      leaveYearType: _parseLeaveYearType(json['leaveYearType']),
      applicableFor: (json['applicableFor'] as num?)?.toInt() ?? 1,
      financialYearStart: json['financialYearStart'] as String?,
      leaveTypes: (json['leaveTypes'] as List<dynamic>?)
          ?.map((e) => LeaveTypeData.fromJson(e as Map<String, dynamic>))
          .toList(),
      createdAt: json['createdAt'] as String?,
      updatedAt: json['updatedAt'] as String?,
      totalLeaves: (json['totalLeaves'] as num?)?.toInt(),
      totalDaysPerYear: (json['totalDaysPerYear'] as num?)?.toInt(),
    );

Map<String, dynamic> _$LeavePolicyDataToJson(LeavePolicyData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'policyName': instance.policyName,
      'leaveYearType': ?_toJsonLeaveYearType(instance.leaveYearType),
      'applicableFor': instance.applicableFor,
      'financialYearStart': ?instance.financialYearStart,
      'leaveTypes': ?instance.leaveTypes,
      'createdAt': ?instance.createdAt,
      'updatedAt': ?instance.updatedAt,
      'totalLeaves': ?instance.totalLeaves,
      'totalDaysPerYear': ?instance.totalDaysPerYear,
    };

LeaveTypeData _$LeaveTypeDataFromJson(Map<String, dynamic> json) =>
    LeaveTypeData(
      id: json['_id'] as String,
      leaveName: json['leaveName'] as String,
      leaveCode: json['leaveCode'] as String,
      leaveType: (json['leaveType'] as num).toInt(),
      eligibleAfterDays: (json['eligibleAfterDays'] as num).toInt(),
      numberOfDaysPerYear: (json['numberOfDaysPerYear'] as num).toInt(),
      carryForwardDays: (json['carryForwardDays'] as num?)?.toInt(),
      medicalDocumentRequired: json['medicalDocumentRequired'] as bool,
      advanceNoticeRequired: json['advanceNoticeRequired'] as bool,
      advanceNoticeDays: (json['advanceNoticeDays'] as List<dynamic>?)
          ?.map(
            (e) => AdvanceNoticeDaysData.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
      status: (json['status'] as num?)?.toInt(),
    );

Map<String, dynamic> _$LeaveTypeDataToJson(LeaveTypeData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'leaveName': instance.leaveName,
      'leaveCode': instance.leaveCode,
      'leaveType': instance.leaveType,
      'eligibleAfterDays': instance.eligibleAfterDays,
      'numberOfDaysPerYear': instance.numberOfDaysPerYear,
      'carryForwardDays': ?instance.carryForwardDays,
      'medicalDocumentRequired': instance.medicalDocumentRequired,
      'advanceNoticeRequired': instance.advanceNoticeRequired,
      'advanceNoticeDays': ?instance.advanceNoticeDays,
      'status': ?instance.status,
    };

AdvanceNoticeDaysData _$AdvanceNoticeDaysDataFromJson(
  Map<String, dynamic> json,
) => AdvanceNoticeDaysData(
  id: json['_id'] as String?,
  leaveDays: (json['leaveDays'] as num).toInt(),
  applyBeforeDays: (json['applyBeforeDays'] as num).toInt(),
);

Map<String, dynamic> _$AdvanceNoticeDaysDataToJson(
  AdvanceNoticeDaysData instance,
) => <String, dynamic>{
  '_id': ?instance.id,
  'leaveDays': instance.leaveDays,
  'applyBeforeDays': instance.applyBeforeDays,
};

CanChangeLeavePolicyResponse _$CanChangeLeavePolicyResponseFromJson(
  Map<String, dynamic> json,
) => CanChangeLeavePolicyResponse(
  canChange: json['canChange'] as bool,
  message: json['message'] as String?,
);

Map<String, dynamic> _$CanChangeLeavePolicyResponseToJson(
  CanChangeLeavePolicyResponse instance,
) => <String, dynamic>{
  'canChange': instance.canChange,
  'message': ?instance.message,
};

ChangeLeavePolicyPreviewResponse _$ChangeLeavePolicyPreviewResponseFromJson(
  Map<String, dynamic> json,
) => ChangeLeavePolicyPreviewResponse(
  currentPolicyId: json['currentPolicyId'] as String?,
  newPolicyId: json['newPolicyId'] as String?,
  newPolicyName: json['newPolicyName'] as String?,
  oldLeaveSummary: (json['oldLeaveSummary'] as List<dynamic>?)
      ?.map((e) => LeavePolicySummaryItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  newLeaveSummary: (json['newLeaveSummary'] as List<dynamic>?)
      ?.map((e) => LeavePolicySummaryItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  newLeaveBalances: (json['newLeaveBalances'] as List<dynamic>?)
      ?.map((e) => NewLeaveBalanceItem.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ChangeLeavePolicyPreviewResponseToJson(
  ChangeLeavePolicyPreviewResponse instance,
) => <String, dynamic>{
  'currentPolicyId': ?instance.currentPolicyId,
  'newPolicyId': ?instance.newPolicyId,
  'newPolicyName': ?instance.newPolicyName,
  'oldLeaveSummary': ?instance.oldLeaveSummary,
  'newLeaveSummary': ?instance.newLeaveSummary,
  'newLeaveBalances': ?instance.newLeaveBalances,
};

LeavePolicySummaryItem _$LeavePolicySummaryItemFromJson(
  Map<String, dynamic> json,
) => LeavePolicySummaryItem(
  leaveCode: json['leaveCode'] as String?,
  leaveName: json['leaveName'] as String?,
  allocated: (json['allocated'] as num?)?.toDouble(),
  taken: (json['taken'] as num?)?.toDouble(),
  remaining: (json['remaining'] as num?)?.toDouble(),
);

Map<String, dynamic> _$LeavePolicySummaryItemToJson(
  LeavePolicySummaryItem instance,
) => <String, dynamic>{
  'leaveCode': ?instance.leaveCode,
  'leaveName': ?instance.leaveName,
  'allocated': ?instance.allocated,
  'taken': ?instance.taken,
  'remaining': ?instance.remaining,
};

NewLeaveBalanceItem _$NewLeaveBalanceItemFromJson(Map<String, dynamic> json) =>
    NewLeaveBalanceItem(
      companyLeaveTypeId: json['companyLeaveTypeId'] as String?,
      leaveName: json['leaveName'] as String?,
      leaveCode: json['leaveCode'] as String?,
      leaveType: (json['leaveType'] as num?)?.toInt(),
      allocatedDays: (json['allocatedDays'] as num?)?.toDouble(),
      takenDays: (json['takenDays'] as num?)?.toDouble(),
    );

Map<String, dynamic> _$NewLeaveBalanceItemToJson(
  NewLeaveBalanceItem instance,
) => <String, dynamic>{
  'companyLeaveTypeId': ?instance.companyLeaveTypeId,
  'leaveName': ?instance.leaveName,
  'leaveCode': ?instance.leaveCode,
  'leaveType': ?instance.leaveType,
  'allocatedDays': ?instance.allocatedDays,
  'takenDays': ?instance.takenDays,
};

LeavePolicyPreviewAllocation _$LeavePolicyPreviewAllocationFromJson(
  Map<String, dynamic> json,
) => LeavePolicyPreviewAllocation(
  leaveType: (json['leaveType'] as num?)?.toInt(),
  leaveCode: json['leaveCode'] as String?,
  leaveName: json['leaveName'] as String?,
  currentBalance: (json['currentBalance'] as num?)?.toDouble(),
  currentTotal: (json['currentTotal'] as num?)?.toDouble(),
  allocatedDays: (json['allocatedDays'] as num?)?.toDouble(),
);

Map<String, dynamic> _$LeavePolicyPreviewAllocationToJson(
  LeavePolicyPreviewAllocation instance,
) => <String, dynamic>{
  'leaveType': ?instance.leaveType,
  'leaveCode': ?instance.leaveCode,
  'leaveName': ?instance.leaveName,
  'currentBalance': ?instance.currentBalance,
  'currentTotal': ?instance.currentTotal,
  'allocatedDays': ?instance.allocatedDays,
};

ConfirmLeavePolicyRequest _$ConfirmLeavePolicyRequestFromJson(
  Map<String, dynamic> json,
) => ConfirmLeavePolicyRequest(
  newPolicyId: json['newPolicyId'] as String,
  leaveBalanceOverrides: (json['leaveBalanceOverrides'] as List<dynamic>)
      .map((e) => LeaveBalanceOverride.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ConfirmLeavePolicyRequestToJson(
  ConfirmLeavePolicyRequest instance,
) => <String, dynamic>{
  'newPolicyId': instance.newPolicyId,
  'leaveBalanceOverrides': instance.leaveBalanceOverrides,
};

LeaveBalanceOverride _$LeaveBalanceOverrideFromJson(
  Map<String, dynamic> json,
) => LeaveBalanceOverride(
  leaveCode: json['leaveCode'] as String,
  allocatedDays: (json['allocatedDays'] as num).toDouble(),
);

Map<String, dynamic> _$LeaveBalanceOverrideToJson(
  LeaveBalanceOverride instance,
) => <String, dynamic>{
  'leaveCode': instance.leaveCode,
  'allocatedDays': instance.allocatedDays,
};
