import 'package:security_saas/src/data/services/network/response/response.dart';

sealed class ViewAttendanceInfoEvent {}

final class EditManualAttendance extends ViewAttendanceInfoEvent {
  final int type;
  final String attendanceId;
  final String date;
  final String time;

  EditManualAttendance({required this.type, required this.attendanceId, required this.date, required this.time});
}

final class DeleteManualAttendance extends ViewAttendanceInfoEvent {
  final String id;

  DeleteManualAttendance({required this.id});
}

final class AddManualAttendance extends ViewAttendanceInfoEvent {
  final Attendance attendance;

  AddManualAttendance({required this.attendance});
}

final class RefreshAttendanceInfo extends ViewAttendanceInfoEvent {
  RefreshAttendanceInfo();
}

final class BackgroundRefreshAttendanceInfo extends ViewAttendanceInfoEvent {
  BackgroundRefreshAttendanceInfo();
}
