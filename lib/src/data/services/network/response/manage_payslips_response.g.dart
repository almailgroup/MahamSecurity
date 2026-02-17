// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'manage_payslips_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MonthlyStatusResponse _$MonthlyStatusResponseFromJson(
  Map<String, dynamic> json,
) => MonthlyStatusResponse(
  month: (json['month'] as num?)?.toInt(),
  year: (json['year'] as num?)?.toInt(),
  totalGuards: (json['totalGuards'] as num?)?.toInt(),
  paid: (json['paid'] as num?)?.toInt(),
  status: json['status'] as String?,
);

Map<String, dynamic> _$MonthlyStatusResponseToJson(
  MonthlyStatusResponse instance,
) => <String, dynamic>{
  'month': instance.month,
  'year': instance.year,
  'totalGuards': instance.totalGuards,
  'paid': instance.paid,
  'status': instance.status,
};

DashboardSummaryResponse _$DashboardSummaryResponseFromJson(
  Map<String, dynamic> json,
) => DashboardSummaryResponse(
  totalGuards: (json['totalGuards'] as num?)?.toInt(),
  guardToBePaid: (json['guardToBePaid'] as num?)?.toInt(),
  totalBankTransfer: (json['totalBankTransfer'] as num?)?.toDouble(),
);

Map<String, dynamic> _$DashboardSummaryResponseToJson(
  DashboardSummaryResponse instance,
) => <String, dynamic>{
  'totalGuards': instance.totalGuards,
  'guardToBePaid': instance.guardToBePaid,
  'totalBankTransfer': instance.totalBankTransfer,
};
