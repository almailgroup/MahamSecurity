import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';

final class LeaveDetailsState extends Equatable {
  final LeaveResponseData? leaveDetails;
  final bool loadingHandler;

  @override
  List<Object?> get props => [leaveDetails, loadingHandler];

  const LeaveDetailsState({this.leaveDetails, this.loadingHandler = true});

  LeaveDetailsState copyWith({LeaveResponseData? leaveDetails, bool? loadingHandler}) {
    return LeaveDetailsState(
      leaveDetails: leaveDetails ?? this.leaveDetails,
      loadingHandler: loadingHandler ?? this.loadingHandler,
    );
  }
}
