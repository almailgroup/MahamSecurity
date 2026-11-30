import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'leave_policy_request.g.dart';

@JsonSerializable(includeIfNull: false)
class AddLeavePolicyRequest extends Equatable {
  const AddLeavePolicyRequest({
    this.policyId,
    required this.policyName,
    required this.leaveYearType,
    required this.applicableFor,
    this.financialYearStart,
    required this.leaveTypes,
  });

  factory AddLeavePolicyRequest.fromJson(Map<String, dynamic> json) => _$AddLeavePolicyRequestFromJson(json);

  final String? policyId;
  final String policyName;
  /// Backend enum: CALENDAR=1, FINANCIAL=2, ANNIVERSARY=3
  final int leaveYearType;
  /// Backend enum: GUARD=1, SITE=2, BOTH=3
  final int applicableFor;
  final String? financialYearStart; // ISO date string, required if leaveYearType == 2 (Financial)
  final List<LeaveTypeRequest> leaveTypes;

  @override
  List<Object?> get props => [policyId, policyName, leaveYearType, applicableFor, financialYearStart, leaveTypes];

  Map<String, dynamic> toJson() => _$AddLeavePolicyRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class LeaveTypeRequest extends Equatable {
  const LeaveTypeRequest({
    this.id,
    required this.leaveName,
    required this.leaveCode,
    required this.leaveType,
    required this.eligibleAfterDays,
    required this.numberOfDaysPerYear,
    this.carryForwardDays = 0,
    required this.medicalDocumentRequired,
    required this.advanceNoticeRequired,
    this.advanceNoticeDays = const [],
  });

  factory LeaveTypeRequest.fromJson(Map<String, dynamic> json) => _$LeaveTypeRequestFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String leaveName;
  final String leaveCode;
  final int leaveType; // 1 = paid, 0 = unpaid
  final int eligibleAfterDays;
  final int numberOfDaysPerYear;
  final int carryForwardDays;
  final bool medicalDocumentRequired;
  final bool advanceNoticeRequired;
  final List<AdvanceNoticeDaysRequest> advanceNoticeDays;

  @override
  List<Object?> get props => [
        id,
        leaveName,
        leaveCode,
        leaveType,
        eligibleAfterDays,
        numberOfDaysPerYear,
        carryForwardDays,
        medicalDocumentRequired,
        advanceNoticeRequired,
        advanceNoticeDays,
      ];

  Map<String, dynamic> toJson() => _$LeaveTypeRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class AdvanceNoticeDaysRequest extends Equatable {
  const AdvanceNoticeDaysRequest({
    required this.leaveDays,
    required this.applyBeforeDays,
  });

  factory AdvanceNoticeDaysRequest.fromJson(Map<String, dynamic> json) => _$AdvanceNoticeDaysRequestFromJson(json);

  final int leaveDays;
  final int applyBeforeDays;

  @override
  List<Object?> get props => [leaveDays, applyBeforeDays];

  Map<String, dynamic> toJson() => _$AdvanceNoticeDaysRequestToJson(this);
}

// Old request model for backward compatibility with getLeavePolicy and getLegalData (if used by other features)
// Wait, getLeavePolicy is being updated. Let's keep it if something else uses it or rename it.
// Actually, earlier the code was:
// class LeavePolicyRequest extends Equatable { ... }
// I'll keep the old LeavePolicyRequest just in case it's used somewhere else, but I'll add `leaveType`, `lang` etc.
@JsonSerializable(includeIfNull: false)
class LeavePolicyRequest extends Equatable {
  const LeavePolicyRequest({this.leaveType, this.description, this.lang});

  factory LeavePolicyRequest.fromJson(Map<String, dynamic> json) => _$LeavePolicyRequestFromJson(json);

  final int? leaveType;
  final String? description;
  final String? lang;

  @override
  List<Object?> get props => [leaveType, description, lang];

  Map<String, dynamic> toJson() => _$LeavePolicyRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class GetLeavePoliciesRequest extends PaginationRequest {
  const GetLeavePoliciesRequest({
    required super.page,
    super.limit = AppConstants.pageSize,
    this.policyId,
    this.search,
    this.leaveYearType,
  });

  factory GetLeavePoliciesRequest.fromJson(Map<String, dynamic> json) => _$GetLeavePoliciesRequestFromJson(json);

  final String? policyId;
  final String? search;
  final String? leaveYearType; // 'calendar' | 'financial' | 'anniversary'

  @override
  List<Object?> get props => super.props + [policyId, search, leaveYearType];

  @override
  Map<String, dynamic> toJson() => _$GetLeavePoliciesRequestToJson(this);
}
