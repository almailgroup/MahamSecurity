import 'package:json_annotation/json_annotation.dart';

import '../data.dart';

part 'monthly_payroll_summary_model.g.dart';

@JsonSerializable()
class MonthlyPayrollSummaryModel {
  final MonthlyPayrollSummaryData? data;

  MonthlyPayrollSummaryModel({this.data});

  factory MonthlyPayrollSummaryModel.fromJson(Map<String, dynamic> json) => _$MonthlyPayrollSummaryModelFromJson(json);

  Map<String, dynamic> toJson() => _$MonthlyPayrollSummaryModelToJson(this);
}

@JsonSerializable()
class MonthlyPayrollSummaryData {
  final Guard? guard;
  final Company? company;
  final PayrollSetting? payrollSetting;
  final Summary? summary;
  final PayrollSummary? payrollSummary;
  final bool? isSalaryGiven;
  final dynamic salaryReleasedAt;
  final dynamic salaryReleasedBy;
  final dynamic salaryStatus;
  final int? bonus;
  final String? notes;

  MonthlyPayrollSummaryData({
    this.guard,
    this.company,
    this.payrollSetting,
    this.summary,
    this.payrollSummary,
    this.isSalaryGiven,
    this.salaryReleasedAt,
    this.salaryReleasedBy,
    this.salaryStatus,
    this.bonus,
    this.notes,
  });

  factory MonthlyPayrollSummaryData.fromJson(Map<String, dynamic> json) => _$MonthlyPayrollSummaryDataFromJson(json);

  Map<String, dynamic> toJson() => _$MonthlyPayrollSummaryDataToJson(this);
}

@JsonSerializable()
class Company {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;

  Company({this.id, this.name, this.email, this.mobile});

  factory Company.fromJson(Map<String, dynamic> json) => _$CompanyFromJson(json);

  Map<String, dynamic> toJson() => _$CompanyToJson(this);
}

@JsonSerializable()
class Guard {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? countryId;
  final GuardDetails? guardDetails;

  Guard({this.id, this.name, this.email, this.mobile, this.countryId, this.guardDetails});

  factory Guard.fromJson(Map<String, dynamic> json) => _$GuardFromJson(json);

  Map<String, dynamic> toJson() => _$GuardToJson(this);
}

@JsonSerializable()
class GuardDetails {
  @JsonKey(name: '_id')
  final String? id;
  final String? gender;
  final DateTime? dateOfBirth;
  final String? height;
  final String? weight;
  final String? language;
  final GuardType? guardType;
  final DateTime? joinDate;
  final String? notes;
  final String? guardNumber;

  GuardDetails({
    this.id,
    this.gender,
    this.dateOfBirth,
    this.height,
    this.weight,
    this.language,
    this.guardType,
    this.joinDate,
    this.notes,
    this.guardNumber,
  });

  factory GuardDetails.fromJson(Map<String, dynamic> json) => _$GuardDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$GuardDetailsToJson(this);
}

// @JsonSerializable()
// class GuardType {
//   final String? id;
//   final String? title;
//
//   GuardType({this.id, this.title});
//
//   factory GuardType.fromJson(Map<String, dynamic> json) => _$GuardTypeFromJson(json);
//
//   Map<String, dynamic> toJson() => _$GuardTypeToJson(this);
// }

@JsonSerializable()
class PayrollSetting {
  @JsonKey(name: '_id')
  final String? id;
  final int? basicWage;
  final int? grossWage;
  final int? netWage;
  final int? hourlyWage;
  final int? overTimeWage;
  final BankDetails? bankDetails;

  PayrollSetting({
    this.id,
    this.basicWage,
    this.grossWage,
    this.netWage,
    this.hourlyWage,
    this.overTimeWage,
    this.bankDetails,
  });

  factory PayrollSetting.fromJson(Map<String, dynamic> json) => _$PayrollSettingFromJson(json);

  Map<String, dynamic> toJson() => _$PayrollSettingToJson(this);
}

@JsonSerializable()
class BankDetails {
  final String? accountNumber;
  final String? accountHolderName;
  final String? bankName;
  final String? swiftCode;
  @JsonKey(name: '_id')
  final String? id;

  BankDetails({this.accountNumber, this.accountHolderName, this.bankName, this.swiftCode, this.id});

  factory BankDetails.fromJson(Map<String, dynamic> json) => _$BankDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$BankDetailsToJson(this);
}

@JsonSerializable()
class PayrollSummary {
  final int? totalWage;
  final int? perDayWage;
  final int? presentDaysWage;
  final double? overTimeAmount;
  final int? unpaidLeaveCut;
  final int? taxAmount;
  final double? finalPay;
  final double? netSalary;

  PayrollSummary({this.totalWage, this.perDayWage, this.presentDaysWage, this.overTimeAmount, this.unpaidLeaveCut,this.finalPay,this.netSalary,this.taxAmount});

  factory PayrollSummary.fromJson(Map<String, dynamic> json) => _$PayrollSummaryFromJson(json);

  Map<String, dynamic> toJson() => _$PayrollSummaryToJson(this);
}

@JsonSerializable()
class Summary {
  final int? totalWorkingDays;
  final int? totalPresentDays;
  final Leaves? leaves;
  final int? totalLeaves;
  final int? totalHolidays;
  final int? totalGrossMinutes;
  final int? totalEffectiveMinutes;
  final int? overtimeMinutes;

  Summary({
    this.totalWorkingDays,
    this.totalPresentDays,
    this.leaves,
    this.totalLeaves,
    this.totalHolidays,
    this.totalGrossMinutes,
    this.totalEffectiveMinutes,
    this.overtimeMinutes,
  });

  factory Summary.fromJson(Map<String, dynamic> json) => _$SummaryFromJson(json);

  Map<String, dynamic> toJson() => _$SummaryToJson(this);
}

@JsonSerializable()
class Leaves {
  final int? paid;
  final int? unpaid;
  final int? compOffs;
  final int? floater;

  Leaves({this.paid, this.unpaid, this.compOffs, this.floater});

  factory Leaves.fromJson(Map<String, dynamic> json) => _$LeavesFromJson(json);

  Map<String, dynamic> toJson() => _$LeavesToJson(this);
}
