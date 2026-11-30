import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'leave_policy_response.dart';

part 'leave_setting.g.dart';

@JsonSerializable()
class LeaveSettingResponse extends Equatable {
  const LeaveSettingResponse({this.message, this.data});

  final String? message;
  final LeaveData? data;

  @override
  List<Object?> get props => [message, data];

  factory LeaveSettingResponse.fromJson(Map<String, dynamic> json) => _$LeaveSettingResponseFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveSettingResponseToJson(this);
}

@JsonSerializable()
class LeaveData {
  LeaveData({
    this.allowed,
    this.remaining,
    this.useingLeave,
    this.annualPaidLeave,
    this.annualCompOffsLeave,
    this.annualFloaterLeave,
    this.leaveTypes,
    this.hasAssignment = true,
    this.leaveBalancesRaw,
    this.policyName,
    this.leaveYearType,
    this.effectiveFrom,
    this.weekOffDays,
    this.policyId,
  });

  final LeaveDataMetaData? allowed;
  final LeaveDataMetaData? remaining;
  final LeaveDataMetaData? useingLeave;
  final double? annualPaidLeave;
  final double? annualCompOffsLeave;
  final double? annualFloaterLeave;
  final List<LeaveTypeData>? leaveTypes;
  final bool? hasAssignment;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final List<dynamic>? leaveBalancesRaw;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final String? policyName;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final int? leaveYearType;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final String? effectiveFrom;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final List<int>? weekOffDays;
  @JsonKey(includeFromJson: false, includeToJson: false)
  final String? policyId;

  factory LeaveData.fromJson(Map<String, dynamic> json) => _$LeaveDataFromJson(json);

  factory LeaveData.fromBalancesMap(Map<String, dynamic> map) {
    final assignment = map['assignment'] as Map<String, dynamic>?;
    final list = map['leaveBalances'] as List<dynamic>? ?? [];
    
    final balances = {
      for (final item in list)
        if (item is Map<String, dynamic>)
          item['leaveType'] as int? ?? 0: {
            'allowed': (item['allowed'] ?? item['allocatedDays'] as num?)?.toDouble() ?? 0.0,
            'consumed': (item['consumed'] ?? item['takenDays'] as num?)?.toDouble() ?? 0.0,
            'remaining': (item['remaining'] ?? item['remainingDays'] as num?)?.toDouble() ?? 0.0,
          }
    };

    final rawWeekOff = map['weekOffDays'];
    final weekOffDays = rawWeekOff is List ? rawWeekOff.whereType<num>().map((day) => day.toInt()).toList() : const <int>[];

    final leaveTypes = list
        .whereType<Map<String, dynamic>>()
        .map((item) {
          final id = item['companyLeaveTypeId'] ?? item['leaveTypeId'] ?? item['_id'] ?? item['companyLeaveType'];
          final type = item['leaveType'] as int?;
          if (id == null || type == null) return null;
          return LeaveTypeData(
            id: id.toString(),
            leaveType: type,
            leaveName: item['leaveName']?.toString() ?? '',
            leaveCode: item['leaveCode']?.toString() ?? '',
            eligibleAfterDays: (item['eligibleAfterDays'] as num?)?.toInt() ?? 0,
            numberOfDaysPerYear: (item['allocatedDays'] as num?)?.toInt() ?? 0,
            carryForwardDays: (item['carryForwardDays'] as num?)?.toInt(),
            medicalDocumentRequired: item['medicalDocumentRequired'] as bool? ?? false,
            advanceNoticeRequired: item['advanceNoticeRequired'] as bool? ?? false,
            advanceNoticeDays: (item['advanceNoticeDays'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map(AdvanceNoticeDaysData.fromJson)
                .toList(),
            status: item['status'] as int?,
          );
        })
        .whereType<LeaveTypeData>()
        .toList();

    double val(int type, String key) => (balances[type]?[key] as num?)?.toDouble() ?? 0.0;

    return LeaveData(
      allowed: LeaveDataMetaData(
        annualPaidLeave: val(1, 'allowed'),
        annualUnpaidLeave: val(2, 'allowed'),
        annualCompOffsLeave: val(3, 'allowed').toInt(),
        annualFloaterLeave: val(4, 'allowed').toInt(),
      ),
      remaining: LeaveDataMetaData(
        annualPaidLeave: val(1, 'remaining'),
        annualUnpaidLeave: val(2, 'remaining'),
        annualCompOffsLeave: val(3, 'remaining').toInt(),
        annualFloaterLeave: val(4, 'remaining').toInt(),
      ),
      useingLeave: LeaveDataMetaData(
        annualPaidLeave: val(1, 'consumed'),
        annualUnpaidLeave: val(2, 'consumed'),
        annualCompOffsLeave: val(3, 'consumed').toInt(),
        annualFloaterLeave: val(4, 'consumed').toInt(),
      ),
      leaveTypes: leaveTypes,
      hasAssignment: assignment != null,
      leaveBalancesRaw: list,
      policyName: assignment?['policyName']?.toString(),
      leaveYearType: (assignment?['leaveYearType'] as num?)?.toInt(),
      effectiveFrom: assignment?['effectiveFrom']?.toString(),
      weekOffDays: weekOffDays,
      policyId: assignment?['policyId']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => _$LeaveDataToJson(this);
}

@JsonSerializable()
class LeaveDataMetaData {
  LeaveDataMetaData({
    required this.annualPaidLeave,
    required this.annualUnpaidLeave,
    required this.annualCompOffsLeave,
    required this.annualFloaterLeave,
  });

  final double? annualPaidLeave;
  final double? annualUnpaidLeave;
  final int? annualCompOffsLeave;
  final int? annualFloaterLeave;

  factory LeaveDataMetaData.fromJson(Map<String, dynamic> json) => _$LeaveDataMetaDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveDataMetaDataToJson(this);
}
