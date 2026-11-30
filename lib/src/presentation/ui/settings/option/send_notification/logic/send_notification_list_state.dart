import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/send_notification_response_data.dart';

base class SendNotificationListState extends PaginationListState<SendNotificationData> {
  const SendNotificationListState({super.data, super.error, super.loading, super.reachAtEnd});

  @override
  SendNotificationListState copyWith({
    bool? loading,
    List<SendNotificationData>? data,
    bool? reachAtEnd,
    Object? error,
  }) {
    return SendNotificationListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
    );
  }
}
