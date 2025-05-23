sealed class SecurityAttendanceEvent {}

final class SecurityAttendanceList extends SecurityAttendanceEvent {
  SecurityAttendanceList();
}

final class MonthsList extends SecurityAttendanceEvent {
  MonthsList();
}

final class ChangeMonthTab extends SecurityAttendanceEvent {
  final int? tabIndex;

  ChangeMonthTab({this.tabIndex});
}
