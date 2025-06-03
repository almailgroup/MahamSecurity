import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/presentation/presentation.dart';

sealed class AddManualAttendanceEvent {}

final class AddManualAttendance extends AddManualAttendanceEvent {
  AddManualAttendance();
}

final class FetchGuardList extends AddManualAttendanceEvent {
  FetchGuardList();
}

final class ChangeGuard extends AddManualAttendanceEvent {
  final String value;

  ChangeGuard({required this.value});
}

final class ChangeSchedule extends AddManualAttendanceEvent {
  final ScheduleResponseData? value;

  ChangeSchedule({required this.value});
}

final class ChangeCheckTime extends AddManualAttendanceEvent {
  final String value;
  final CheckTimeType type;

  ChangeCheckTime({required this.value, required this.type});
}

final class ChangeDate extends AddManualAttendanceEvent {
  final String value;

  ChangeDate({required this.value});
}
