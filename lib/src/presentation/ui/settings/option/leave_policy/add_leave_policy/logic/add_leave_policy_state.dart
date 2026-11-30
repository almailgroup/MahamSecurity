import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/leave_policy_model.dart';

class AddLeavePolicyState extends Equatable {
  final String policyName;
  final int? applicableFor;
  final String? leaveYearType;
  final String? startDate;
  final String? endDate;
  final List<LeaveTypeConfig> leaveTypes;
  final bool isViewOnly;
  final ProgressStatus<bool> status;
  final CustomLeavePolicy? existingPolicy;
  final bool isLoading;

  const AddLeavePolicyState({
    this.policyName = '',
    this.applicableFor,
    this.leaveYearType,
    this.startDate,
    this.endDate,
    this.leaveTypes = const [],
    this.isViewOnly = false,
    this.status = const ProgressStatus.initial(),
    this.existingPolicy,
    this.isLoading = false,
  });

  bool get isValid {
    if (policyName.trim().isEmpty || applicableFor == null || leaveYearType == null) return false;
    if (leaveYearType == 'Financial year' && (startDate == null || startDate!.isEmpty)) {
      return false;
    }
    if (leaveTypes.isEmpty) return false;
    return true;
  }

  @override
  List<Object?> get props => [
    policyName,
    applicableFor,
    leaveYearType,
    startDate,
    endDate,
    leaveTypes,
    isViewOnly,
    status,
    existingPolicy,
    isLoading,
  ];

  AddLeavePolicyState clearDates({String? leaveYearType}) {
    return AddLeavePolicyState(
      policyName: policyName,
      applicableFor: applicableFor,
      leaveYearType: leaveYearType ?? this.leaveYearType,
      startDate: null,
      endDate: null,
      leaveTypes: leaveTypes,
      isViewOnly: isViewOnly,
      status: status,
      existingPolicy: existingPolicy,
      isLoading: isLoading,
    );
  }

  AddLeavePolicyState copyWith({
    String? policyName,
    int? applicableFor,
    String? leaveYearType,
    String? startDate,
    String? endDate,
    List<LeaveTypeConfig>? leaveTypes,
    bool? isViewOnly,
    ProgressStatus<bool>? status,
    CustomLeavePolicy? existingPolicy,
    bool? isLoading,
  }) {
    return AddLeavePolicyState(
      policyName: policyName ?? this.policyName,
      applicableFor: applicableFor ?? this.applicableFor,
      leaveYearType: leaveYearType ?? this.leaveYearType,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      leaveTypes: leaveTypes ?? this.leaveTypes,
      isViewOnly: isViewOnly ?? this.isViewOnly,
      status: status ?? this.status,
      existingPolicy: existingPolicy ?? this.existingPolicy,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}
