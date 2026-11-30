import 'package:equatable/equatable.dart';

class AccountDeleteRequestApprovalRejectRequest extends Equatable {
  const AccountDeleteRequestApprovalRejectRequest({
    required this.requestId,
    required this.status,
    this.rejectReason,
  });

  final String requestId;
  final int status;
  final String? rejectReason;

  Map<String, dynamic> toJson() => {
    'requestId': requestId,
    'status': status,
    if (rejectReason != null) 'rejectReason': rejectReason,
  };

  @override
  List<Object?> get props => [requestId, status, rejectReason];
}
