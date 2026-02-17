import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';

part 'bank_bonus_overtime.g.dart';

@JsonSerializable()
class BankBonusOvertimeResponse extends Equatable {
  const BankBonusOvertimeResponse({
    required this.id,
    required this.name,
    required this.email,
    required this.guardDetails,
    required this.paysettingExist,
    required this.bankDetails,
    required this.payslipReleased,
    required this.profileImage,
    required this.month,
    required this.overtimeMinutes,
    required this.bonusAmount,
    required this.salaryData,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final GuardDetails? guardDetails;
  final bool? paysettingExist;
  final BankDetails? bankDetails;
  final bool? payslipReleased;
  final String? month;
  final String? profileImage;
  final int? overtimeMinutes;
  final int? bonusAmount;
  final SalaryData? salaryData;

  factory BankBonusOvertimeResponse.fromJson(Map<String, dynamic> json) => _$BankBonusOvertimeResponseFromJson(json);

  Map<String, dynamic> toJson() => _$BankBonusOvertimeResponseToJson(this);

  @override
  List<Object?> get props => [
    id,
    name,
    email,
    guardDetails,
    paysettingExist,
    profileImage,
    bankDetails,
    payslipReleased,
    month,
    overtimeMinutes,
    bonusAmount,
  ];

  BankBonusOvertimeResponse copyWith({
    String? id,
    String? name,
    String? email,
    String? profileImage,
    GuardDetails? guardDetails,
    bool? paysettingExist,
    BankDetails? bankDetails,
    bool? payslipReleased,
    String? month,
    int? overtimeMinutes,
    int? bonusAmount,
    SalaryData? salaryData,
  }) {
    return BankBonusOvertimeResponse(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      guardDetails: guardDetails ?? this.guardDetails,
      profileImage: profileImage ?? this.profileImage,
      paysettingExist: paysettingExist ?? this.paysettingExist,
      bankDetails: bankDetails ?? this.bankDetails,
      payslipReleased: payslipReleased ?? this.payslipReleased,
      month: month ?? this.month,
      overtimeMinutes: overtimeMinutes ?? this.overtimeMinutes,
      bonusAmount: bonusAmount ?? this.bonusAmount,
      salaryData: salaryData ?? this.salaryData,
    );
  }
}

@JsonSerializable()
class GuardDetails extends Equatable {
  const GuardDetails({required this.id, required this.guardType, required this.joinDate, required this.guardNumber});

  @JsonKey(name: '_id')
  final String? id;
  final GuardType? guardType;
  final DateTime? joinDate;
  final String? guardNumber;

  GuardDetails copyWith({String? id, GuardType? guardType, DateTime? joinDate, String? guardNumber}) {
    return GuardDetails(
      id: id ?? this.id,
      guardType: guardType ?? this.guardType,
      joinDate: joinDate ?? this.joinDate,
      guardNumber: guardNumber ?? this.guardNumber,
    );
  }

  factory GuardDetails.fromJson(Map<String, dynamic> json) => _$GuardDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$GuardDetailsToJson(this);

  @override
  List<Object?> get props => [id, guardType, joinDate, guardNumber];
}

@JsonSerializable()
class SalaryData extends Equatable {
  const SalaryData({
    required this.id,
    required this.overtimeMinutes,
    required this.bankDetails,
    required this.bonus,
    required this.isSalaryGiven,
    required this.isEmailSent,
  });

  @JsonKey(name: '_id')
  final String? id;
  final int? overtimeMinutes;
  final BankDetails? bankDetails;
  final int? bonus;
  final bool? isSalaryGiven;
  final bool? isEmailSent;

  SalaryData copyWith({
    String? id,
    int? overtimeMinutes,
    BankDetails? bankDetails,
    int? bonus,
    bool? isSalaryGiven,
    bool? isEmailSent,
  }) {
    return SalaryData(
      id: id ?? this.id,
      overtimeMinutes: overtimeMinutes ?? this.overtimeMinutes,
      bankDetails: bankDetails ?? this.bankDetails,
      bonus: bonus ?? this.bonus,
      isSalaryGiven: isSalaryGiven ?? this.isSalaryGiven,
      isEmailSent: isEmailSent ?? this.isEmailSent,
    );
  }

  factory SalaryData.fromJson(Map<String, dynamic> json) => _$SalaryDataFromJson(json);

  Map<String, dynamic> toJson() => _$SalaryDataToJson(this);

  @override
  List<Object?> get props => [id, overtimeMinutes, bankDetails, bonus, isSalaryGiven, isEmailSent];
}
