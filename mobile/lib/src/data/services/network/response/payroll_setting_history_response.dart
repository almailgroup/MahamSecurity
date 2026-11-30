import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';

part 'payroll_setting_history_response.g.dart';

@JsonSerializable()
class PayrollSettingHistoryItem extends Equatable {
  const PayrollSettingHistoryItem({
    this.id,
    this.payrollSettingId,
    this.basicWage,
    this.grossWage,
    this.netWage,
    this.effectedDate,
    this.createdAt,
    this.updatedAt,
    this.isCurrent,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? payrollSettingId;
  final int? basicWage;
  final int? grossWage;
  final int? netWage;
  final DateTime? effectedDate;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final bool? isCurrent;

  factory PayrollSettingHistoryItem.fromJson(Map<String, dynamic> json) => _$PayrollSettingHistoryItemFromJson(json);

  Map<String, dynamic> toJson() => _$PayrollSettingHistoryItemToJson(this);

  @override
  List<Object?> get props => [
    id,
    payrollSettingId,
    basicWage,
    grossWage,
    netWage,
    effectedDate,
    createdAt,
    updatedAt,
    isCurrent,
  ];
}

@JsonSerializable()
class PayrollSettingHistoryResponse extends Equatable {
  const PayrollSettingHistoryResponse({this.employee, this.records = const []});

  final GuardData? employee;
  final List<PayrollSettingHistoryItem> records;

  factory PayrollSettingHistoryResponse.fromJson(Map<String, dynamic> json) =>
      _$PayrollSettingHistoryResponseFromJson(json);

  Map<String, dynamic> toJson() => _$PayrollSettingHistoryResponseToJson(this);

  @override
  List<Object?> get props => [employee, records];
}
