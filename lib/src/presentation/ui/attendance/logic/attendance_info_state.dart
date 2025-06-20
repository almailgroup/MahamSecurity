import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';

final class AttendanceInfoState extends ListState<GuardAttendanceData> {
  final AttendanceArgs? args;
  final GuardAttendanceData? guardAttendanceInfoData;
  final bool isLoading;

  @override
  List<Object?> get props => [...super.props, args, guardAttendanceInfoData, isLoading];

  const AttendanceInfoState({
    this.args,
    this.guardAttendanceInfoData,
    this.isLoading = true,
    super.data,
    super.error,
    super.loading,
  });

  AttendanceInfoState copyWithState({
    AttendanceArgs? args,
    GuardAttendanceData? guardAttendanceInfoList,
    bool? isLoading,
    List<GuardAttendanceData>? data,
    Object? Function()? error,
    bool? loading,
  }) {
    return AttendanceInfoState(
      args: args ?? this.args,
      guardAttendanceInfoData: guardAttendanceInfoList ?? guardAttendanceInfoData,
      isLoading: isLoading ?? this.isLoading,
      data: data ?? this.data,
      error: error != null ? error() : this.error,
      loading: loading ?? this.loading,
    );
  }
}
