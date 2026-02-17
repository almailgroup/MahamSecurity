import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';

part 'payroll_response_data.g.dart';

@JsonSerializable()
class PayrollResponseData extends Equatable {
  const PayrollResponseData({
    this.id,
    this.guard,
    this.moduleType,
    this.basicWage,
    this.grossWage,
    this.netWage,
    this.hourlyWage,
    this.overTimeWage,
    this.pfContributionType,
    this.bankDetails,
    this.createdAt,
    this.updatedAt,
    this.guardDetails,
    this.isReleasedAllMonthSalary,
    this.hasValidWorkPeriod,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? guard;
  final String? moduleType;
  final int? basicWage;
  final int? grossWage;
  final int? netWage;
  final int? hourlyWage;
  final double? overTimeWage;
  final int? pfContributionType;
  final BankDetails? bankDetails;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final GuardData? guardDetails;
  final bool? isReleasedAllMonthSalary;
  final bool? hasValidWorkPeriod;

  factory PayrollResponseData.fromJson(Map<String, dynamic> json) => _$PayrollResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$PayrollResponseDataToJson(this);

  @override
  List<Object?> get props => [
    id,
    guard,
    moduleType,
    basicWage,
    grossWage,
    netWage,
    hourlyWage,
    overTimeWage,
    pfContributionType,
    bankDetails,
    createdAt,
    updatedAt,
    guardDetails,
    isReleasedAllMonthSalary,
    hasValidWorkPeriod,
  ];

  PayrollResponseData copyWith({
    String? id,
    String? guard,
    String? moduleType,
    int? basicWage,
    int? grossWage,
    int? netWage,
    int? hourlyWage,
    double? overTimeWage,
    int? pfContributionType,
    BankDetails? bankDetails,
    DateTime? createdAt,
    DateTime? updatedAt,
    GuardData? guardDetails,
    bool? isReleasedAllMonthSalary,
    bool? hasValidWorkPeriod,
  }) {
    return PayrollResponseData(
      id: id ?? this.id,
      guard: guard ?? this.guard,
      moduleType: moduleType ?? this.moduleType,
      basicWage: basicWage ?? this.basicWage,
      grossWage: grossWage ?? this.grossWage,
      netWage: netWage ?? this.netWage,
      hourlyWage: hourlyWage ?? this.hourlyWage,
      overTimeWage: overTimeWage ?? this.overTimeWage,
      pfContributionType: pfContributionType ?? this.pfContributionType,
      bankDetails: bankDetails ?? this.bankDetails,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      guardDetails: guardDetails ?? this.guardDetails,
      isReleasedAllMonthSalary: isReleasedAllMonthSalary ?? this.isReleasedAllMonthSalary,
      hasValidWorkPeriod: hasValidWorkPeriod ?? this.hasValidWorkPeriod,
    );
  }
}

@JsonSerializable()
class BankDetails extends Equatable {
  const BankDetails({
    required this.accountNumber,
    required this.accountHolderName,
    required this.bankName,
    required this.swiftCode,
    required this.id,
  });

  final String? accountNumber;
  final String? accountHolderName;
  final String? bankName;
  final String? swiftCode;

  @JsonKey(name: '_id')
  final String? id;

  BankDetails copyWith({
    String? accountNumber,
    String? accountHolderName,
    String? bankName,
    String? swiftCode,
    String? id,
  }) {
    return BankDetails(
      accountNumber: accountNumber ?? this.accountNumber,
      accountHolderName: accountHolderName ?? this.accountHolderName,
      bankName: bankName ?? this.bankName,
      swiftCode: swiftCode ?? this.swiftCode,
      id: id ?? this.id,
    );
  }

  factory BankDetails.fromJson(Map<String, dynamic> json) => _$BankDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$BankDetailsToJson(this);

  @override
  List<Object?> get props => [accountNumber, accountHolderName, bankName, swiftCode, id];
}
