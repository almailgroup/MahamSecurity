import 'package:security_saas/src/presentation/presentation.dart';

sealed class CreateShiftingEvent {}

final class SetCreateShiftingList extends CreateShiftingEvent {
  final String? shiftName;

  SetCreateShiftingList({required this.shiftName});
}

final class GetSitesList extends CreateShiftingEvent {
  final String? siteId;

  GetSitesList({required this.siteId});
}

final class ChangeDropdownValue extends CreateShiftingEvent {
  final dynamic type;
  final ShiftingDropdownType shiftingDropdownType;

  ChangeDropdownValue({required this.type, required this.shiftingDropdownType});
}

final class ChangeTime extends CreateShiftingEvent {
  final String? value;
  final TimeType type;

  ChangeTime({required this.value, required this.type});
}

final class CreateShift extends CreateShiftingEvent {
  final CreateShiftingType type;

  CreateShift({required this.type});
}
