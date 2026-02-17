import 'package:flutter/animation.dart';

sealed class ReleaseSalaryEvent {
  const ReleaseSalaryEvent();
}

final class GetMonthlyPayrollEvent extends ReleaseSalaryEvent {
  final int? month;
  final int? year;

  const GetMonthlyPayrollEvent({this.month, this.year});
}

final class MonthEvent extends ReleaseSalaryEvent {
  final String value;

  const MonthEvent(this.value);
}

final class YearEvent extends ReleaseSalaryEvent {
  final String value;

  const YearEvent(this.value);
}

final class MonthYearEvent extends ReleaseSalaryEvent {
  const MonthYearEvent();
}

final class GetOneGuardEvent extends ReleaseSalaryEvent {
  const GetOneGuardEvent();
}

final class DownloadPaySlipEvent extends ReleaseSalaryEvent {
  VoidCallback onTapSuccess;
  VoidCallback onTapFailed;

  DownloadPaySlipEvent({required this.onTapSuccess, required this.onTapFailed});
}
