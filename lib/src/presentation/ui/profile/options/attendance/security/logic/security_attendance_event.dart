sealed class SecurityAttendanceEvent {}

final class MonthsList extends SecurityAttendanceEvent {
  MonthsList();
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
