import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';

final class TicketListState extends ListState<TicketListModel> {
  final List<TicketListModel> list;
  final bool isLoading;
  final bool reachAtEnd;

  const TicketListState({
    this.list = const [],
    this.isLoading = false,
    this.reachAtEnd = false,
    super.data,
    super.error,
    super.loading,
  });

  @override
  List<Object?> get props => [...super.props, list, isLoading, reachAtEnd];

  @override
  TicketListState copyWith({
    List<TicketListModel>? list,
    bool? isLoading,
    bool? reachAtEnd,
    List<TicketListModel>? data,
    Object? error,
    bool? loading,
  }) {
    return TicketListState(
      list: list ?? this.list,
      isLoading: isLoading ?? this.isLoading,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      data: data ?? this.data,
      error: error ?? this.error,
      loading: loading ?? this.loading,
    );
  }
}
