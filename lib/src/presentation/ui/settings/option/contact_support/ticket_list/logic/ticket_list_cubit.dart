import 'package:flutter/material.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/support_repository.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/subscription_mixin.dart';

base class TicketListCubit extends BaseCubit<TicketListState> with StreamSubscriptionMixin {
  TicketListCubit({required SupportRepository supportRepository, required LoadingHandler loadingHandler})
    : _supportRepository = supportRepository,
      _loadingHandler = loadingHandler,
      super(const TicketListState()) {
    addAllSubscriptions([EventDispatcher.instance.on<UpdateTicketStatus>().listen(_updateTicketStatus)]);
  }

  final SupportRepository _supportRepository;
  final LoadingHandler _loadingHandler;

  Future<List<TicketListModel>?> getTicketList() async {
    emit(state.copyWith(isLoading: true));

    final result = await processRequest(
          () => _supportRepository.getTicketList(
        page: (state.list.length ~/ 10) + 1,
        limit: 10,
      ),
      errorHandler: (error, stackTrace) {
        emit(state.copyWith(isLoading: false, error: error));
      },
    );

    if (result != null) {
      emit(
        state.copyWith(
          list: List.from(state.list)..addAll(result),
          reachAtEnd: result.length < 10,
          isLoading: false,
        ),
      );
      return result;
    }

    return null;
  }

  void scrollToEnd(BuildContext context) {
    if (state.isLoading || state.reachAtEnd) return;
    getTicketList();
  }

  Future<void> onRefresh() async {
    if (state.isLoading) return;
    emit(state.copyWith(list: [], reachAtEnd: false, isLoading: false));
    getTicketList();
  }

  Future<void> closeTicket(String ticketId) async {
    try {
      final result = await processRequest(
        () => _supportRepository.closeTicket(ticketId: ticketId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        List<TicketListModel> tempList = List.from(state.list);
        final index = tempList.indexWhere((ticketList) => ticketList.ticketId == ticketId);

        if (index != -1) {
          tempList[index] = tempList[index].copyWith(status: SupportTicketType.closed.value);
          emit(state.copyWith(list: tempList));
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void _updateTicketStatus(UpdateTicketStatus data) {
    if (isClosed) return;
    List<TicketListModel> tempList = List.from(state.list);
    final index = tempList.indexWhere((ticketList) => ticketList.ticketId == data.ticketId);

    if (index != -1) {
      final status = SupportTicketType.values.firstWhere((element) => element.value == data.status).value;
      tempList[index] = tempList[index].copyWith(status: status);
      emit(state.copyWith(list: tempList));
    } else {
      Log.debug('Invalid index ===> $index');
    }
  }
}
