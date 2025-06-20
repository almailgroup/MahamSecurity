import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';

final class LeaveDetailsState extends ListState<LeaveResponseData> {
  const LeaveDetailsState({
    this.leaveDetails,
    super.data,
    super.error,
    super.loading,
  });

  final LeaveResponseData? leaveDetails;

  @override
  List<Object?> get props => [...super.props, leaveDetails];

  @override
  LeaveDetailsState copyWith({
    List<LeaveResponseData>? data,
    Object? error,
    bool? loading,
    LeaveResponseData? leaveDetails,
  }) {
    return LeaveDetailsState(
      data: data ?? this.data,
      error: error ?? this.error,
      loading: loading ?? this.loading,
      leaveDetails: leaveDetails ?? this.leaveDetails,
    );
  }
}
