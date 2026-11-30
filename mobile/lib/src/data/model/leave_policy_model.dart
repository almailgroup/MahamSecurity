import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/leave_policy_response.dart';

class LeaveTypeConfig extends Equatable {
  final String id;
  final String name;
  final String code;
  final bool isActive;
  final bool isPaid;
  final int eligibleAfterDays;
  final int totalLeaves;
  final int carryForwardDays;
  final bool requiresMedicalDocument;
  final bool requiresAdvanceNotice;
  final List<NoticeRuleConfig> noticeRules;

  const LeaveTypeConfig({
    required this.id,
    required this.name,
    this.code = '',
    this.isActive = true,
    this.isPaid = true,
    this.eligibleAfterDays = 0,
    required this.totalLeaves,
    this.carryForwardDays = 0,
    this.requiresMedicalDocument = false,
    this.requiresAdvanceNotice = false,
    this.noticeRules = const [],
  });

  factory LeaveTypeConfig.fromApi(LeaveTypeData data) {
    return LeaveTypeConfig(
      id: data.id,
      name: data.leaveName,
      code: data.leaveCode,
      isActive: data.status == 1,
      isPaid: data.leaveType == 1,
      eligibleAfterDays: data.eligibleAfterDays,
      totalLeaves: data.numberOfDaysPerYear,
      carryForwardDays: data.carryForwardDays ?? 0,
      requiresMedicalDocument: data.medicalDocumentRequired,
      requiresAdvanceNotice: data.advanceNoticeRequired,
      noticeRules: data.advanceNoticeDays
              ?.map((rule) => NoticeRuleConfig(
                    leaveDays: rule.leaveDays,
                    applyBeforeDays: rule.applyBeforeDays,
                  ))
              .toList() ??
          [],
    );
  }

  @override
  List<Object?> get props => [
    id,
    name,
    code,
    isActive,
    isPaid,
    eligibleAfterDays,
    totalLeaves,
    carryForwardDays,
    requiresMedicalDocument,
    requiresAdvanceNotice,
    noticeRules,
  ];
}

class NoticeRuleConfig extends Equatable {
  final int leaveDays;
  final int applyBeforeDays;

  const NoticeRuleConfig({required this.leaveDays, required this.applyBeforeDays});

  @override
  List<Object?> get props => [leaveDays, applyBeforeDays];
}

class CustomLeavePolicy extends Equatable {
  final String id;
  final String policyName;
  final String leaveYearType;
  final int applicableFor;
  final String? startDate;
  final String? endDate;
  final List<LeaveTypeConfig> leaveTypes;
  final int? totalDaysPerYear;
  final int? totalLeavesFromApi;

  const CustomLeavePolicy({
    required this.id,
    required this.policyName,
    required this.leaveYearType,
    this.applicableFor = 1,
    this.startDate,
    this.endDate,
    this.leaveTypes = const [],
    this.totalDaysPerYear,
    this.totalLeavesFromApi,
  });

  factory CustomLeavePolicy.fromApi(LeavePolicyData data) {
    String formattedLeaveYearType = 'Calendar year';
    if (data.leaveYearType == 2) formattedLeaveYearType = 'Financial year';
    if (data.leaveYearType == 3) formattedLeaveYearType = 'Anniversary';

    String? startStr;
    String? endStr;
    if (data.financialYearStart != null) {
      try {
        final parsed = DateTime.parse(data.financialYearStart!);
        // For UI, we need dd/MM/yyyy
        startStr = '${parsed.day.toString().padLeft(2, '0')}/${parsed.month.toString().padLeft(2, '0')}/${parsed.year}';
        final end = DateTime(parsed.year + 1, parsed.month, parsed.day)
            .subtract(const Duration(days: 1));
        endStr = '${end.day.toString().padLeft(2, '0')}/${end.month.toString().padLeft(2, '0')}/${end.year}';
      } catch (_) {}
    }

    return CustomLeavePolicy(
      id: data.id,
      policyName: data.policyName,
      leaveYearType: formattedLeaveYearType,
      applicableFor: data.applicableFor,
      startDate: startStr,
      endDate: endStr,
      leaveTypes:
          data.leaveTypes?.map(LeaveTypeConfig.fromApi).toList() ?? [],
      totalDaysPerYear: data.totalDaysPerYear,
      totalLeavesFromApi: data.totalLeaves,
    );
  }

  int get totalLeaves {
    if (totalLeavesFromApi != null && totalLeavesFromApi! > 0) {
      return totalLeavesFromApi!;
    }
    if (totalDaysPerYear != null && totalDaysPerYear! > 0) {
      return totalDaysPerYear!;
    }
    return leaveTypes.fold<int>(0, (total, leaveType) => total + leaveType.totalLeaves);
  }

  @override
  List<Object?> get props => [
        id,
        policyName,
        leaveYearType,
        applicableFor,
        startDate,
        endDate,
        leaveTypes,
        totalDaysPerYear,
        totalLeavesFromApi,
      ];
}
