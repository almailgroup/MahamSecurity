import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/presentation/presentation.dart';

sealed class AddManualAttendanceEvent {}

final class AddManualAttendance extends AddManualAttendanceEvent {
  AddManualAttendance();
}

final class FetchGuardList extends AddManualAttendanceEvent {
  FetchGuardList();
}

final class InitializeFromAttendanceInfo extends AddManualAttendanceEvent {
  InitializeFromAttendanceInfo();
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

final class FetchShiftContext extends AddManualAttendanceEvent {
  FetchShiftContext();
}

final class ChangeActionType extends AddManualAttendanceEvent {
  final int? value;

  ChangeActionType({required this.value});
}

final class ChangePenaltyAmount extends AddManualAttendanceEvent {
  final String value;

  ChangePenaltyAmount({required this.value});
}

final class ChangeReason extends AddManualAttendanceEvent {
  final String value;

  ChangeReason({required this.value});
}
