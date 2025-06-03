part of 'availability_setting_bloc.dart';


class AvailabilitySettingState extends Equatable {
  final bool loading;
  final List<int> data;
  final Object? error;
  final ProgressStatus<bool> status;
  const AvailabilitySettingState({
    this.loading = false,
    this.status = const ProgressStatus.initial(),
    this.data = const [],
    this.error,
  });

  AvailabilitySettingState copyWith({
    bool? loading,
    List<int>? data,
    Object? error,
    ProgressStatus<bool>? status,
  }) {
    return AvailabilitySettingState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      error: error,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [loading, data, error,status];
}
