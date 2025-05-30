part of 'availability_setting_bloc.dart';


class AvailabilitySettingState extends Equatable {
  final bool loading;
  final List<int> data;
  final Object? error;

  const AvailabilitySettingState({
    this.loading = false,
    this.data = const [],
    this.error,
  });

  AvailabilitySettingState copyWith({
    bool? loading,
    List<int>? data,
    Object? error,
  }) {
    return AvailabilitySettingState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      error: error,
    );
  }

  @override
  List<Object?> get props => [loading, data, error];
}
