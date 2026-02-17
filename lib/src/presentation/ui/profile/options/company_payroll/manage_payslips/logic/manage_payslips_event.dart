sealed class ManagePayslipsEvent {}

class GetMonthlyStatusData extends ManagePayslipsEvent {
  final int? year;

  GetMonthlyStatusData({this.year});
}

class GetDashboardSummary extends ManagePayslipsEvent {
  final int? month;
  final int? year;

  GetDashboardSummary({this.month, this.year});
}

class SelectMonth extends ManagePayslipsEvent {
  final int month;
  final int year;

  SelectMonth({required this.month, required this.year});
}

class SelectYear extends ManagePayslipsEvent {
  final int year;

  SelectYear(this.year);
}

class RefreshPage extends ManagePayslipsEvent {
  RefreshPage();
}
