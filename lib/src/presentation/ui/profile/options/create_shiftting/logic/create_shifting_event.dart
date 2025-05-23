import 'package:security_saas/src/presentation/presentation.dart';

sealed class CreateShiftingEvent {}

final class SetCreateShiftingList extends CreateShiftingEvent {
  SetCreateShiftingList();
}

final class ChangeShiftingType extends CreateShiftingEvent {
  final String? type;

  ChangeShiftingType({required this.type});
}

final class ChangeTime extends CreateShiftingEvent {
  final String? value;
  final TimeType type;

  ChangeTime({required this.value, required this.type});
}
