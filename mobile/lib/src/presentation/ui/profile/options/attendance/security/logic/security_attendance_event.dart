import 'package:flutter/material.dart';

sealed class SecurityAttendanceEvent {}

final class MonthsList extends SecurityAttendanceEvent {
  final BuildContext context;

  MonthsList(this.context);
}

final class ChangeMonthTab extends SecurityAttendanceEvent {
  final int? tabIndex;

  ChangeMonthTab({this.tabIndex});
}

final class GuardAttendanceEvent extends SecurityAttendanceEvent {
  final String? fromDate;
  final String? toDate;

  GuardAttendanceEvent({this.fromDate, this.toDate});
}

final class ChangeYear extends SecurityAttendanceEvent {
  final String value;

  ChangeYear({required this.value});
}

final class MonthYearEvent extends SecurityAttendanceEvent {
  MonthYearEvent();
}
