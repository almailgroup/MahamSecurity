import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'monthly_payroll_summary_model.dart';

part 'slips_details_model.g.dart';

@JsonSerializable()
class SlipsDetailsModel {
  final SlipsDetailsData? data;

  SlipsDetailsModel({this.data});

  List<Object?> get props => [data];

  factory SlipsDetailsModel.fromJson(Map<String, dynamic> json) => _$SlipsDetailsModelFromJson(json);

  Map<String, dynamic> toJson() => _$SlipsDetailsModelToJson(this);
}

@JsonSerializable()
class SlipsDetailsData extends Equatable {
  @JsonKey(name: '_id')
  final String? id;
  final AssignUserData? assigneeId;
  final String? company;
  final int? month;
  final int? year;
  final double? basicWage;
  final double? grossWage;
  final double? netWage;
  final int? totalWorkingDays;
  final int? totalAttendanceDays;
  final int? totalPresentDays;
  final int? totalHolidays;
  final int? totalGrossMinutes;
  final int? totalEffectiveMinutes;
  final double? perDayWage;
  final double? presentDaysWage;
  final int? hourlyWage;
  final double? overTimeWage;
  final int? overtimeMinutes;
  final double? overtimeAmount;
  final double? leaveDeductions;
  final double? absentDeductions;
  final double? penaltyDeductions;
  final Leaves? leaves;
  final int? taxAmount;
  final BankDetails? bankDetails;
  final double? bonus;
  final String? bonusNote;
  final double? finalSalary;
  final int? status;
  final DateTime? releasedAt;
  final Guard? releasedBy;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  @JsonKey(name: '__v')
  final int? v;

  const SlipsDetailsData({
    this.id,
    this.assigneeId,
    this.company,
    this.month,
    this.year,
    this.basicWage,
    this.grossWage,
    this.netWage,
    this.totalWorkingDays,
    this.totalAttendanceDays,
    this.totalPresentDays,
    this.totalHolidays,
    this.totalGrossMinutes,
    this.totalEffectiveMinutes,
    this.perDayWage,
    this.presentDaysWage,
    this.hourlyWage,
    this.overTimeWage,
    this.overtimeMinutes,
    this.overtimeAmount,
    this.leaveDeductions,
    this.absentDeductions,
    this.penaltyDeductions,
    this.leaves,
    this.taxAmount,
    this.bankDetails,
    this.bonus,
    this.bonusNote,
    this.finalSalary,
    this.status,
    this.releasedAt,
    this.releasedBy,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.v,
  });

  @override
  List<Object?> get props => [
    id,
    assigneeId,
    company,
    month,
    year,
    basicWage,
    grossWage,
    netWage,
    totalWorkingDays,
    totalAttendanceDays,
    totalPresentDays,
    totalHolidays,
    totalGrossMinutes,
    totalEffectiveMinutes,
    perDayWage,
    presentDaysWage,
    hourlyWage,
    overTimeWage,
    overtimeMinutes,
    overtimeAmount,
    leaveDeductions,
    absentDeductions,
    penaltyDeductions,
    leaves,
    taxAmount,
    bankDetails,
    bonus,
    bonusNote,
    finalSalary,
    status,
    releasedAt,
    releasedBy,
    isDeleted,
    createdAt,
    updatedAt,
    v,
  ];

  factory SlipsDetailsData.fromJson(Map<String, dynamic> json) => _$SlipsDetailsDataFromJson(json);

  Map<String, dynamic> toJson() => _$SlipsDetailsDataToJson(this);
}

@JsonSerializable()
class BankDetails extends Equatable {
  final String? accountNumber;
  final String? accountHolderName;
  final String? bankName;
  final String? swiftCode;
  @JsonKey(name: '_id')
  final String? id;

  const BankDetails({this.accountNumber, this.accountHolderName, this.bankName, this.swiftCode, this.id});

  @override
  List<Object?> get props => [accountNumber, accountHolderName, bankName, swiftCode, id];

  factory BankDetails.fromJson(Map<String, dynamic> json) => _$BankDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$BankDetailsToJson(this);
}

@JsonSerializable()
class AssignUserData extends Equatable {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;

  const AssignUserData({this.id, this.name, this.email, this.mobile});

  @override
  List<Object?> get props => [id, name, email, mobile];

  factory AssignUserData.fromJson(Map<String, dynamic> json) => _$AssignUserDataFromJson(json);

  Map<String, dynamic> toJson() => _$AssignUserDataToJson(this);
}
