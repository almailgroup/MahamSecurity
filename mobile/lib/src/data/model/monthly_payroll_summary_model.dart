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
  final bool? isEmailSent;
  final String? salaryReleasedAt;
  final String? salaryReleasedBy;
  final int? salaryStatus;
  final double? bonus;
  final String? bonusNote;
  final String? notes;
  final int? isDeleted;
  final DateTime? deletedAt;
  final SalarySetting? salarySetting;
  final int? deletedDayOfMonth;
  final bool? isEligibleForSalary;

  MonthlyPayrollSummaryData({
    this.guard,
    this.company,
    this.payrollSetting,
    this.summary,
    this.payrollSummary,
    this.isSalaryGiven,
    this.isEmailSent,
    this.salaryReleasedAt,
    this.salaryReleasedBy,
    this.salaryStatus,
    this.bonus,
    this.bonusNote,
    this.notes,
    this.isDeleted,
    this.deletedAt,
    this.deletedDayOfMonth,
    this.isEligibleForSalary,
    this.salarySetting,
  });

  factory MonthlyPayrollSummaryData.fromJson(Map<String, dynamic> json) => _$MonthlyPayrollSummaryDataFromJson(json);

  Map<String, dynamic> toJson() => _$MonthlyPayrollSummaryDataToJson(this);

  MonthlyPayrollSummaryData copyWith({
    Guard? guard,
    Company? company,
    PayrollSetting? payrollSetting,
    Summary? summary,
    PayrollSummary? payrollSummary,
    bool? isSalaryGiven,
    bool? isEmailSent,
    String? salaryReleasedAt,
    String? salaryReleasedBy,
    int? salaryStatus,
    double? bonus,
    String? bonusNote,
    String? notes,
    int? isDeleted,
    DateTime? deletedAt,
    SalarySetting? salarySetting,
    int? deletedDayOfMonth,
    bool? isEligibleForSalary,
  }) {
    return MonthlyPayrollSummaryData(
      guard: guard ?? this.guard,
      company: company ?? this.company,
      payrollSetting: payrollSetting ?? this.payrollSetting,
      summary: summary ?? this.summary,
      payrollSummary: payrollSummary ?? this.payrollSummary,
      isSalaryGiven: isSalaryGiven ?? this.isSalaryGiven,
      isEmailSent: isEmailSent ?? this.isEmailSent,
      salaryReleasedAt: salaryReleasedAt ?? this.salaryReleasedAt,
      salaryReleasedBy: salaryReleasedBy ?? this.salaryReleasedBy,
      salaryStatus: salaryStatus ?? this.salaryStatus,
      bonus: bonus ?? this.bonus,
      bonusNote: bonusNote ?? this.bonusNote,
      notes: notes ?? this.notes,
      isDeleted: isDeleted ?? this.isDeleted,
      deletedAt: deletedAt ?? this.deletedAt,
      salarySetting: salarySetting ?? this.salarySetting,
      deletedDayOfMonth: deletedDayOfMonth ?? this.deletedDayOfMonth,
      isEligibleForSalary: isEligibleForSalary ?? this.isEligibleForSalary,
    );
  }
}

@JsonSerializable()
class Company {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final CompanyDetails? companyDetails;

  Company({this.id, this.name, this.email, this.mobile, this.companyDetails});

  factory Company.fromJson(Map<String, dynamic> json) => _$CompanyFromJson(json);

  Map<String, dynamic> toJson() => _$CompanyToJson(this);

  Company copyWith({String? id, String? name, String? email, String? mobile, CompanyDetails? companyDetails}) {
    return Company(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      companyDetails: companyDetails ?? this.companyDetails,
    );
  }
}

@JsonSerializable()
class Guard {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? countryId;
  final String? profileImage;
  final GuardDetails? guardDetails;
  final DateTime? joinDate;

  Guard({
    this.id,
    this.name,
    this.email,
    this.profileImage,
    this.mobile,
    this.countryId,
    this.guardDetails,
    this.joinDate,
  });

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
  final double? basicWage;
  final double? grossWage;
  final double? netWage;
  final double? hourlyWage;
  final double? overTimeWage;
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
  final double? totalWage;
  final double? perDayWage;
  final double? presentDaysWage;
  final double? overTimeAmount;
  final double? unpaidLeaveCut;
  final double? leaveDeductions;
  final double? absentDeductions;
  final double? penaltyDeductions;
  final double? taxAmount;
  final double? finalPay;
  final double? netSalary;

  PayrollSummary({
    this.totalWage,
    this.perDayWage,
    this.presentDaysWage,
    this.overTimeAmount,
    this.unpaidLeaveCut,
    this.leaveDeductions,
    this.absentDeductions,
    this.penaltyDeductions,
    this.finalPay,
    this.netSalary,
    this.taxAmount,
  });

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

@JsonSerializable()
class SalarySetting {
  SalarySetting({
    this.id,
    this.companyId,
    this.type,
    this.days,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.v,
  });
  @JsonKey(name: '_id')
  final String? id;
  final String? companyId;
  final int? type;
  final int? days;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  @JsonKey(name: '__v')
  final int? v;

  factory SalarySetting.fromJson(Map<String, dynamic> json) => _$SalarySettingFromJson(json);

  Map<String, dynamic> toJson() => _$SalarySettingToJson(this);
}
