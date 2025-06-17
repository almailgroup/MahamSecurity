import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/log.dart';

final class SupportRepository extends BaseRepository {
  SupportRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<List<TicketListModel>> getTicketList({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getTicketList(PaginationRequest(page: page, limit: limit));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<TicketListModel>> getChatList({
    int page = 1,
    int limit = AppConstants.pageSize,
    required String ticketId,
  }) async {
    try {
      final response = await _apiClientService.getChatListTicket(
        ChatListRequest(page: page, limit: limit, ticketId: ticketId),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<TicketListModel> getTicketDetails(String id) async {
    try {
      final response = await _apiClientService.getTicketDetails(id);
      Log.debug('response===>$response');
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> createTicket({
    required String message,
    required String subject,
    required List<String> mediaMessage,
    required int msgType,
  }) async {
    try {
      await _apiClientService.createTicket(
        CreateTicketRequest(message: message, mediaMessage: mediaMessage, msgType: msgType, subject: subject),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendMessage({
    required String message,
    required String ticketId,
    required List<String> mediaMessage,
    required int msgType,
  }) async {
    try {
      await _apiClientService.sendMessage(
        ChatListDataRequest(message: message, mediaMessage: mediaMessage, msgType: msgType, ticketId: ticketId),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> closeTicket({required String ticketId}) async {
    try {
      await _apiClientService.closeTicket(ticketId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
