/*
{
"month": 1,
"year": 2025,
"totalGuards": 0,
"paid": 0,
"status": "NO_EMPLOYEES"
}
*/
import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'manage_payslips_response.g.dart';

@JsonSerializable()
class MonthlyStatusResponse extends Equatable {
  const MonthlyStatusResponse({this.month, this.year, this.totalGuards, this.paid, this.status});

  final int? month;
  final int? year;
  final int? totalGuards;
  final int? paid;
  final String? status;

  @override
  List<Object?> get props => [month, year, totalGuards, paid, status];

  factory MonthlyStatusResponse.fromJson(Map<String, dynamic> json) => _$MonthlyStatusResponseFromJson(json);

  Map<String, dynamic> toJson() => _$MonthlyStatusResponseToJson(this);
}

@JsonSerializable()
class DashboardSummaryResponse extends Equatable {
  const DashboardSummaryResponse({this.totalGuards, this.guardToBePaid, this.totalBankTransfer});

  final int? totalGuards;
  final int? guardToBePaid;
  final double? totalBankTransfer;

  @override
  List<Object?> get props => [totalGuards, guardToBePaid, totalBankTransfer];

  factory DashboardSummaryResponse.fromJson(Map<String, dynamic> json) => _$DashboardSummaryResponseFromJson(json);

  Map<String, dynamic> toJson() => _$DashboardSummaryResponseToJson(this);
}
