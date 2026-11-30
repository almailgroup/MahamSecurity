import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/utils/constants.dart';

final class SupportRepository extends BaseRepository {
  SupportRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<List<TicketListModel>> getTicketList({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? userType,
    String? search,
    int? status,
    int? reviewStatus,
    String? listScope,
  }) async {
    try {
      final response = await _apiClientService.getTicketList(
        SupportTicketListRequest(
          page: page,
          limit: limit,
          userType: userType,
          search: search,
          status: status,
          reviewStatus: reviewStatus,
          listScope: listScope,
        ),
      );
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
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SupportRoleModel>> getSupportRolesList() async {
    try {
      return await _apiClientService.getSupportRolesList(module: 'support');
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SupportRoleUserModel>> getRoleUsersList({required String roleId}) async {
    try {
      return await _apiClientService.getRoleUser(roleId: roleId, module: 'support');
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> createTicket({
    required String message,
    required String subject,
    required List<String> mediaMessage,
    required int msgType,
    required String assignTo,
  }) async {
    try {
      await _apiClientService.createTicket(
        CreateTicketRequest(
          message: message,
          mediaMessage: mediaMessage,
          msgType: msgType,
          subject: subject,
          assignToRoleId: assignTo,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendMessage({
    String? message,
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

  Future<bool> approveTicket({
    required String ticketId,
    required int assignType,
    required String assignTo,
    required String assignmentNotes,
    List<String>? assignToUserIds,
  }) async {
    try {
      await _apiClientService.approveTicket(
        ApproveTicketRequest(
          ticketId: ticketId,
          assignType: assignType,
          assignTo: assignTo,
          assignmentNotes: assignmentNotes,
          assignToUserIds: assignToUserIds,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> assignTicket({
    required String ticketId,
    required int assignType,
    required String assignTo,
    required String assignmentNotes,
    List<String>? assignToUserIds,
  }) async {
    try {
      await _apiClientService.assignTicket(
        ApproveTicketRequest(
          ticketId: ticketId,
          assignType: assignType,
          assignTo: assignTo,
          assignmentNotes: assignmentNotes,
          assignToUserIds: assignToUserIds,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GuardDefaultSiteModel?> getGuardDefaultSite({required String ticketId}) async {
    try {
      return await _apiClientService.getGuardDefaultSite(ticketId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<TicketEscalationHistoryItem>> getEscalationHistory({required String ticketId}) async {
    try {
      return await _apiClientService.getEscalationHistory(ticketId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
