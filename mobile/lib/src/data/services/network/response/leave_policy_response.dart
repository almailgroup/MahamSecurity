// ignore: depend_on_referenced_packages
import 'package:collection/collection.dart';
import 'package:json_annotation/json_annotation.dart';

part 'leave_policy_response.g.dart';

@JsonSerializable(includeIfNull: false)
class LeavePolicyResponseData {
  LeavePolicyResponseData({this.description});

  final String? description;

  factory LeavePolicyResponseData.fromJson(Map<String, dynamic> json) => _$LeavePolicyResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeavePolicyResponseDataToJson(this);
}

@JsonSerializable(includeIfNull: false)
class LeavePolicyData {
  LeavePolicyData({
    required this.id,
    required this.policyName,
    required this.leaveYearType,
    this.applicableFor = 1,
    this.financialYearStart,
    this.leaveTypes,
    this.createdAt,
    this.updatedAt,
    this.totalLeaves,
    this.totalDaysPerYear,
  });

  @JsonKey(name: '_id')
  final String id;
  final String policyName;
  @JsonKey(fromJson: _parseLeaveYearType, toJson: _toJsonLeaveYearType)
  final int leaveYearType;
  /// Backend enum: GUARD=1, SITE=2, BOTH=3. Older policies belong to employees.
  final int applicableFor;
  final String? financialYearStart;
  final List<LeaveTypeData>? leaveTypes;
  final String? createdAt;
  final String? updatedAt;
  final int? totalLeaves;
  final int? totalDaysPerYear;

  factory LeavePolicyData.fromJson(Map<String, dynamic> json) => _$LeavePolicyDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeavePolicyDataToJson(this);
}

int _parseLeaveYearType(dynamic value) {
  if (value is num) {
    return value.toInt();
  }
  if (value is String) {
    switch (value) {
      case 'calendar':
        return 1;
      case 'financial':
        return 2;
      case 'anniversary':
        return 3;
      default:
        final parsed = int.tryParse(value);
        if (parsed != null) return parsed;
    }
  }
  return 1; // Default fallback to Calendar Year
}

dynamic _toJsonLeaveYearType(int value) => value;

@JsonSerializable(includeIfNull: false)
class LeaveTypeData {
  LeaveTypeData({
    required this.id,
    required this.leaveName,
    required this.leaveCode,
    required this.leaveType,
    required this.eligibleAfterDays,
    required this.numberOfDaysPerYear,
    this.carryForwardDays,
    required this.medicalDocumentRequired,
    required this.advanceNoticeRequired,
    this.advanceNoticeDays,
    this.status,
  });

  @JsonKey(name: '_id')
  final String id;
  final String leaveName;
  final String leaveCode;
  final int leaveType;
  final int eligibleAfterDays;
  final int numberOfDaysPerYear;
  final int? carryForwardDays;
  final bool medicalDocumentRequired;
  final bool advanceNoticeRequired;
  final List<AdvanceNoticeDaysData>? advanceNoticeDays;
  final int? status; // Assuming 1 = active, 0 = inactive for PATCH update status

  factory LeaveTypeData.fromJson(Map<String, dynamic> json) => _$LeaveTypeDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveTypeDataToJson(this);
}

@JsonSerializable(includeIfNull: false)
class AdvanceNoticeDaysData {
  AdvanceNoticeDaysData({
    this.id,
    required this.leaveDays,
    required this.applyBeforeDays,
  });

  @JsonKey(name: '_id')
  final String? id;
  final int leaveDays;
  final int applyBeforeDays;

  factory AdvanceNoticeDaysData.fromJson(Map<String, dynamic> json) => _$AdvanceNoticeDaysDataFromJson(json);

  Map<String, dynamic> toJson() => _$AdvanceNoticeDaysDataToJson(this);
}

@JsonSerializable(includeIfNull: false)
class CanChangeLeavePolicyResponse {
  CanChangeLeavePolicyResponse({
    required this.canChange,
    this.message,
  });

  final bool canChange;
  final String? message;

  factory CanChangeLeavePolicyResponse.fromJson(Map<String, dynamic> json) =>
      _$CanChangeLeavePolicyResponseFromJson(json);

  Map<String, dynamic> toJson() => _$CanChangeLeavePolicyResponseToJson(this);
}

@JsonSerializable(includeIfNull: false)
class ChangeLeavePolicyPreviewResponse {
  ChangeLeavePolicyPreviewResponse({
    this.currentPolicyId,
    this.newPolicyId,
    this.newPolicyName,
    this.oldLeaveSummary,
    this.newLeaveSummary,
    this.newLeaveBalances,
  });

  final String? currentPolicyId;
  final String? newPolicyId;
  final String? newPolicyName;
  final List<LeavePolicySummaryItem>? oldLeaveSummary;
  final List<LeavePolicySummaryItem>? newLeaveSummary;
  final List<NewLeaveBalanceItem>? newLeaveBalances;

  List<LeavePolicyPreviewAllocation>? get newAllocations {
    if (newLeaveBalances == null) return null;
    final list = <LeavePolicyPreviewAllocation>[];
    for (final item in newLeaveBalances!) {
      if (item.leaveCode == null) continue;
      final oldSummary = oldLeaveSummary?.firstWhereOrNull((e) => e.leaveCode == item.leaveCode);
      list.add(LeavePolicyPreviewAllocation(
        leaveType: item.leaveType,
        leaveCode: item.leaveCode,
        leaveName: item.leaveName,
        currentBalance: oldSummary?.remaining ?? 0.0,
        currentTotal: oldSummary?.allocated ?? 0.0,
        allocatedDays: item.allocatedDays ?? 0.0,
      ));
    }
    return list;
  }

  List<LeavePolicyPreviewAllocation>? get removedAllocations {
    if (oldLeaveSummary == null) return null;
    final list = <LeavePolicyPreviewAllocation>[];
    final newCodes = newLeaveBalances?.map((e) => e.leaveCode).toSet() ?? {};
    for (final item in oldLeaveSummary!) {
      if (item.leaveCode == null) continue;
      if (!newCodes.contains(item.leaveCode)) {
        list.add(LeavePolicyPreviewAllocation(
          leaveCode: item.leaveCode,
          leaveName: item.leaveName,
          currentBalance: item.remaining ?? 0.0,
          currentTotal: item.allocated ?? 0.0,
        ));
      }
    }
    return list;
  }

  factory ChangeLeavePolicyPreviewResponse.fromJson(Map<String, dynamic> json) =>
      _$ChangeLeavePolicyPreviewResponseFromJson(json);

  Map<String, dynamic> toJson() => _$ChangeLeavePolicyPreviewResponseToJson(this);
}

@JsonSerializable(includeIfNull: false)
class LeavePolicySummaryItem {
  LeavePolicySummaryItem({
    this.leaveCode,
    this.leaveName,
    this.allocated,
    this.taken,
    this.remaining,
  });

  final String? leaveCode;
  final String? leaveName;
  final double? allocated;
  final double? taken;
  final double? remaining;

  factory LeavePolicySummaryItem.fromJson(Map<String, dynamic> json) =>
      _$LeavePolicySummaryItemFromJson(json);

  Map<String, dynamic> toJson() => _$LeavePolicySummaryItemToJson(this);
}

@JsonSerializable(includeIfNull: false)
class NewLeaveBalanceItem {
  NewLeaveBalanceItem({
    this.companyLeaveTypeId,
    this.leaveName,
    this.leaveCode,
    this.leaveType,
    this.allocatedDays,
    this.takenDays,
  });

  final String? companyLeaveTypeId;
  final String? leaveName;
  final String? leaveCode;
  final int? leaveType;
  final double? allocatedDays;
  final double? takenDays;

  factory NewLeaveBalanceItem.fromJson(Map<String, dynamic> json) =>
      _$NewLeaveBalanceItemFromJson(json);

  Map<String, dynamic> toJson() => _$NewLeaveBalanceItemToJson(this);
}

@JsonSerializable(includeIfNull: false)
class LeavePolicyPreviewAllocation {
  LeavePolicyPreviewAllocation({
    this.leaveType,
    this.leaveCode,
    this.leaveName,
    this.currentBalance,
    this.currentTotal,
    this.allocatedDays,
  });

  final int? leaveType;
  final String? leaveCode;
  final String? leaveName;
  final double? currentBalance;
  final double? currentTotal;
  final double? allocatedDays;

  factory LeavePolicyPreviewAllocation.fromJson(Map<String, dynamic> json) =>
      _$LeavePolicyPreviewAllocationFromJson(json);

  Map<String, dynamic> toJson() => _$LeavePolicyPreviewAllocationToJson(this);
}

@JsonSerializable(includeIfNull: false)
class ConfirmLeavePolicyRequest {
  ConfirmLeavePolicyRequest({
    required this.newPolicyId,
    required this.leaveBalanceOverrides,
  });

  final String newPolicyId;
  final List<LeaveBalanceOverride> leaveBalanceOverrides;

  factory ConfirmLeavePolicyRequest.fromJson(Map<String, dynamic> json) =>
      _$ConfirmLeavePolicyRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ConfirmLeavePolicyRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class LeaveBalanceOverride {
  LeaveBalanceOverride({
    required this.leaveCode,
    required this.allocatedDays,
  });

  final String leaveCode;
  final double allocatedDays;

  factory LeaveBalanceOverride.fromJson(Map<String, dynamic> json) =>
      _$LeaveBalanceOverrideFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveBalanceOverrideToJson(this);
}

