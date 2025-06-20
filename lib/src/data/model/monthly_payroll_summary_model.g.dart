// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'monthly_payroll_summary_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MonthlyPayrollSummaryModel _$MonthlyPayrollSummaryModelFromJson(
        Map<String, dynamic> json) =>
    MonthlyPayrollSummaryModel(
      data: json['data'] == null
          ? null
          : MonthlyPayrollSummaryData.fromJson(
              json['data'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$MonthlyPayrollSummaryModelToJson(
        MonthlyPayrollSummaryModel instance) =>
    <String, dynamic>{
      'data': instance.data,
    };

MonthlyPayrollSummaryData _$MonthlyPayrollSummaryDataFromJson(
        Map<String, dynamic> json) =>
    MonthlyPayrollSummaryData(
      guard: json['guard'] == null
          ? null
          : Guard.fromJson(json['guard'] as Map<String, dynamic>),
      company: json['company'] == null
          ? null
          : Company.fromJson(json['company'] as Map<String, dynamic>),
      payrollSetting: json['payrollSetting'] == null
          ? null
          : PayrollSetting.fromJson(
              json['payrollSetting'] as Map<String, dynamic>),
      summary: json['summary'] == null
          ? null
          : Summary.fromJson(json['summary'] as Map<String, dynamic>),
      payrollSummary: json['payrollSummary'] == null
          ? null
          : PayrollSummary.fromJson(
              json['payrollSummary'] as Map<String, dynamic>),
      isSalaryGiven: json['isSalaryGiven'] as bool?,
      salaryReleasedAt: json['salaryReleasedAt'],
      salaryReleasedBy: json['salaryReleasedBy'],
      salaryStatus: json['salaryStatus'],
      bonus: (json['bonus'] as num?)?.toInt(),
      notes: json['notes'] as String?,
    );

Map<String, dynamic> _$MonthlyPayrollSummaryDataToJson(
        MonthlyPayrollSummaryData instance) =>
    <String, dynamic>{
      'guard': instance.guard,
      'company': instance.company,
      'payrollSetting': instance.payrollSetting,
      'summary': instance.summary,
      'payrollSummary': instance.payrollSummary,
      'isSalaryGiven': instance.isSalaryGiven,
      'salaryReleasedAt': instance.salaryReleasedAt,
      'salaryReleasedBy': instance.salaryReleasedBy,
      'salaryStatus': instance.salaryStatus,
      'bonus': instance.bonus,
      'notes': instance.notes,
    };

Company _$CompanyFromJson(Map<String, dynamic> json) => Company(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
    );

Map<String, dynamic> _$CompanyToJson(Company instance) => <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'mobile': instance.mobile,
    };

Guard _$GuardFromJson(Map<String, dynamic> json) => Guard(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      countryId: json['countryId'] as String?,
      guardDetails: json['guardDetails'] == null
          ? null
          : GuardDetails.fromJson(json['guardDetails'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$GuardToJson(Guard instance) => <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'mobile': instance.mobile,
      'countryId': instance.countryId,
      'guardDetails': instance.guardDetails,
    };

GuardDetails _$GuardDetailsFromJson(Map<String, dynamic> json) => GuardDetails(
      id: json['_id'] as String?,
      gender: json['gender'] as String?,
      dateOfBirth: json['dateOfBirth'] == null
          ? null
          : DateTime.parse(json['dateOfBirth'] as String),
      height: json['height'] as String?,
      weight: json['weight'] as String?,
      language: json['language'] as String?,
      guardType: json['guardType'] == null
          ? null
          : GuardType.fromJson(json['guardType'] as Map<String, dynamic>),
      joinDate: json['joinDate'] == null
          ? null
          : DateTime.parse(json['joinDate'] as String),
      notes: json['notes'] as String?,
      guardNumber: json['guardNumber'] as String?,
    );

Map<String, dynamic> _$GuardDetailsToJson(GuardDetails instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'gender': instance.gender,
      'dateOfBirth': instance.dateOfBirth?.toIso8601String(),
      'height': instance.height,
      'weight': instance.weight,
      'language': instance.language,
      'guardType': instance.guardType,
      'joinDate': instance.joinDate?.toIso8601String(),
      'notes': instance.notes,
      'guardNumber': instance.guardNumber,
    };

PayrollSetting _$PayrollSettingFromJson(Map<String, dynamic> json) =>
    PayrollSetting(
      id: json['_id'] as String?,
      basicWage: (json['basicWage'] as num?)?.toInt(),
      grossWage: (json['grossWage'] as num?)?.toInt(),
      netWage: (json['netWage'] as num?)?.toInt(),
      hourlyWage: (json['hourlyWage'] as num?)?.toInt(),
      overTimeWage: (json['overTimeWage'] as num?)?.toInt(),
      bankDetails: json['bankDetails'] == null
          ? null
          : BankDetails.fromJson(json['bankDetails'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PayrollSettingToJson(PayrollSetting instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'basicWage': instance.basicWage,
      'grossWage': instance.grossWage,
      'netWage': instance.netWage,
      'hourlyWage': instance.hourlyWage,
      'overTimeWage': instance.overTimeWage,
      'bankDetails': instance.bankDetails,
    };

BankDetails _$BankDetailsFromJson(Map<String, dynamic> json) => BankDetails(
      accountNumber: json['accountNumber'] as String?,
      accountHolderName: json['accountHolderName'] as String?,
      bankName: json['bankName'] as String?,
      swiftCode: json['swiftCode'] as String?,
      id: json['_id'] as String?,
    );

Map<String, dynamic> _$BankDetailsToJson(BankDetails instance) =>
    <String, dynamic>{
      'accountNumber': instance.accountNumber,
      'accountHolderName': instance.accountHolderName,
      'bankName': instance.bankName,
      'swiftCode': instance.swiftCode,
      '_id': instance.id,
    };

PayrollSummary _$PayrollSummaryFromJson(Map<String, dynamic> json) =>
    PayrollSummary(
      totalWage: (json['totalWage'] as num?)?.toInt(),
      perDayWage: (json['perDayWage'] as num?)?.toInt(),
      presentDaysWage: (json['presentDaysWage'] as num?)?.toInt(),
      overTimeAmount: (json['overTimeAmount'] as num?)?.toDouble(),
      unpaidLeaveCut: (json['unpaidLeaveCut'] as num?)?.toInt(),
      finalPay: (json['finalPay'] as num?)?.toDouble(),
      netSalary: (json['netSalary'] as num?)?.toDouble(),
      taxAmount: (json['taxAmount'] as num?)?.toInt(),
    );

Map<String, dynamic> _$PayrollSummaryToJson(PayrollSummary instance) =>
    <String, dynamic>{
      'totalWage': instance.totalWage,
      'perDayWage': instance.perDayWage,
      'presentDaysWage': instance.presentDaysWage,
      'overTimeAmount': instance.overTimeAmount,
      'unpaidLeaveCut': instance.unpaidLeaveCut,
      'taxAmount': instance.taxAmount,
      'finalPay': instance.finalPay,
      'netSalary': instance.netSalary,
    };

Summary _$SummaryFromJson(Map<String, dynamic> json) => Summary(
      totalWorkingDays: (json['totalWorkingDays'] as num?)?.toInt(),
      totalPresentDays: (json['totalPresentDays'] as num?)?.toInt(),
      leaves: json['leaves'] == null
          ? null
          : Leaves.fromJson(json['leaves'] as Map<String, dynamic>),
      totalLeaves: (json['totalLeaves'] as num?)?.toInt(),
      totalHolidays: (json['totalHolidays'] as num?)?.toInt(),
      totalGrossMinutes: (json['totalGrossMinutes'] as num?)?.toInt(),
      totalEffectiveMinutes: (json['totalEffectiveMinutes'] as num?)?.toInt(),
      overtimeMinutes: (json['overtimeMinutes'] as num?)?.toInt(),
    );

Map<String, dynamic> _$SummaryToJson(Summary instance) => <String, dynamic>{
      'totalWorkingDays': instance.totalWorkingDays,
      'totalPresentDays': instance.totalPresentDays,
      'leaves': instance.leaves,
      'totalLeaves': instance.totalLeaves,
      'totalHolidays': instance.totalHolidays,
      'totalGrossMinutes': instance.totalGrossMinutes,
      'totalEffectiveMinutes': instance.totalEffectiveMinutes,
      'overtimeMinutes': instance.overtimeMinutes,
    };

Leaves _$LeavesFromJson(Map<String, dynamic> json) => Leaves(
      paid: (json['paid'] as num?)?.toInt(),
      unpaid: (json['unpaid'] as num?)?.toInt(),
      compOffs: (json['compOffs'] as num?)?.toInt(),
      floater: (json['floater'] as num?)?.toInt(),
    );

Map<String, dynamic> _$LeavesToJson(Leaves instance) => <String, dynamic>{
      'paid': instance.paid,
      'unpaid': instance.unpaid,
      'compOffs': instance.compOffs,
      'floater': instance.floater,
    };
