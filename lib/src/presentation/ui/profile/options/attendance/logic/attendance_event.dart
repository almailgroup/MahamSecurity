sealed class AttendanceEvent {}

final class AttendanceList extends AttendanceEvent {
  AttendanceList();
}

final class MonthsList extends AttendanceEvent {
  MonthsList();
}

final class ChangeMonthTab extends AttendanceEvent {
  final int? tabIndex;

  ChangeMonthTab({this.tabIndex});
}


