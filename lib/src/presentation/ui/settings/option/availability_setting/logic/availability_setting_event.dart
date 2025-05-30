part of 'availability_setting_bloc.dart';


abstract class AvailabilitySettingEvent extends Equatable {
  const AvailabilitySettingEvent();

  @override
  List<Object?> get props => [];
}

class SaveAvailability extends AvailabilitySettingEvent {
  final List<int> availableDays;

  const SaveAvailability({required this.availableDays});

  @override
  List<Object?> get props => [availableDays];
}

class UpdateAvailabilityDays extends AvailabilitySettingEvent {
  final List<int> activeDays;

  const UpdateAvailabilityDays(this.activeDays);

  @override
  List<Object?> get props => [activeDays];
}

class ToggleDayAvailability extends AvailabilitySettingEvent {
  final int dayIndex;
  final bool isAvailable;

  const ToggleDayAvailability({required this.dayIndex, required this.isAvailable});

  @override
  List<Object?> get props => [dayIndex, isAvailable];
}
