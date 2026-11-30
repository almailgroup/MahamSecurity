import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';

final class LeaveBalanceState extends Equatable {
  final LeaveData? leaveData;

  @override
  List<Object?> get props => [leaveData];

  const LeaveBalanceState({this.leaveData});

  LeaveBalanceState copyWith({LeaveData? leaveData}) {
    return LeaveBalanceState(leaveData: leaveData ?? this.leaveData);
  }
}
