import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';

class TicketListState extends Equatable {
  final List<TicketListModel> list;
  final bool isLoading;
  final bool reachAtEnd;

  const TicketListState({this.list = const [], this.isLoading = false, this.reachAtEnd = false});

  @override
  List<Object?> get props => [list, isLoading, reachAtEnd];

  TicketListState copyWith({List<TicketListModel>? list, bool? isLoading, bool? reachAtEnd}) {
    return TicketListState(
      list: list ?? this.list,
      isLoading: isLoading ?? this.isLoading,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
    );
  }
}
