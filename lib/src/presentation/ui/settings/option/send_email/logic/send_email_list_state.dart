import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/data/services/network/response/send_email_response_data.dart';

base class SendEmailListState extends PaginationListState<SendEmailData> {
  const SendEmailListState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.targetTypeFilter,
    this.fromDateFilter,
    this.toDateFilter,
  });

  final SendTargetType? targetTypeFilter;
  final DateTime? fromDateFilter;
  final DateTime? toDateFilter;

  @override
  SendEmailListState copyWith({
    bool? loading,
    List<SendEmailData>? data,
    bool? reachAtEnd,
    Object? error,
    SendTargetType? targetTypeFilter,
    DateTime? fromDateFilter,
    DateTime? toDateFilter,
    bool clearTargetTypeFilter = false,
    bool clearFromDateFilter = false,
    bool clearToDateFilter = false,
  }) {
    return SendEmailListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      targetTypeFilter: clearTargetTypeFilter ? null : (targetTypeFilter ?? this.targetTypeFilter),
      fromDateFilter: clearFromDateFilter ? null : (fromDateFilter ?? this.fromDateFilter),
      toDateFilter: clearToDateFilter ? null : (toDateFilter ?? this.toDateFilter),
    );
  }
}
