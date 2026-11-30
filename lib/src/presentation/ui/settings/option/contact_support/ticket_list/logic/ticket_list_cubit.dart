import 'dart:async';

import 'package:flutter/material.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/support_repository.dart';
import 'package:security_saas/src/data/services/export_service.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/subscription_mixin.dart';

base class TicketListCubit extends BaseCubit<TicketListState> with StreamSubscriptionMixin {
  TicketListCubit({
    required SupportRepository supportRepository,
    this.filterUserType,
    this.listScope,
    this.adminTickets = false,
  }) : _supportRepository = supportRepository,
       super(const TicketListState()) {
    addAllSubscriptions([EventDispatcher.instance.on<UpdateTicketStatus>().listen(_updateTicketStatus)]);
  }

  final SupportRepository _supportRepository;
  final int? filterUserType;
  final String? listScope;
  final bool adminTickets;
  Timer? _debounce;
  String? search;
  SupportTicketReviewStatus? reviewStatusFilter;
  SupportTicketType? statusFilter;

  String? get userTypeQuery {
    if (adminTickets || filterUserType == UserType.companyRole.value) return '3,4';
    return filterUserType?.toString();
  }

  Future<List<TicketListModel>?> getTicketList() async {
    emit(state.copyWith(isLoading: true));

    final result = await processRequest(
      () => _supportRepository.getTicketList(
        page: (state.list.length ~/ 10) + 1,
        limit: 10,
        userType: userTypeQuery,
        search: search,
        status: statusFilter?.value,
        reviewStatus: reviewStatusFilter?.value,
        listScope: listScope,
      ),
      errorHandler: (error, stackTrace) {
        emit(state.copyWith(isLoading: false, error: error));
      },
    );

    if (result != null) {
      emit(
        state.copyWith(list: List.from(state.list)..addAll(result), reachAtEnd: result.length < 10, isLoading: false),
      );
      return result;
    }

    return null;
  }

  void onSearch(String query) {
    search = query.trim();
    if (_debounce?.isActive ?? false) {
      _debounce!.cancel();
    }
    _debounce = Timer(const Duration(milliseconds: 500), onRefresh);
  }

  void applyFilter({SupportTicketReviewStatus? reviewStatus, SupportTicketType? status}) {
    reviewStatusFilter = reviewStatus;
    statusFilter = status;
    onRefresh();
  }

  void scrollToEnd(BuildContext context) {
    if (state.isLoading || state.reachAtEnd) return;
    getTicketList();
  }

  Future<void> onRefresh() async {
    if (state.isLoading) return;
    emit(state.copyWith(list: [], reachAtEnd: false, isLoading: true));
    await getTicketList();
  }

  Future<void> exportTicketList({
    required int exportType,
    required VoidCallback onStart,
    required VoidCallback onStop,
    required void Function(String filePath) onSuccess,
  }) async {
    try {
      onStart();

      final Map<String, dynamic> queryParams = {
        if (search?.isNotEmpty == true) 'search': search,
        if (statusFilter?.value != null) 'status': statusFilter?.value,
        if (reviewStatusFilter?.value != null) 'reviewStatus': reviewStatusFilter?.value,
        if (userTypeQuery != null) 'userType': userTypeQuery,
        if (listScope != null && listScope!.isNotEmpty) 'listScope': listScope,
        'exportType': exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = exportType == 1 ? ExportType.excel : ExportType.pdf;

      final filePath = await exportService.downloadFile(
        endpoint: '/support/export-ticket',
        queryParameters: queryParams,
        fileNamePrefix: 'support-tickets',
        exportType: type,
      );
      onStop();
      onSuccess(filePath);
    } catch (error, stackTrace) {
      onStop();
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

  Future<List<SupportRoleModel>?> fetchSupportRolesList() async {
    return processRequest(_supportRepository.getSupportRolesList);
  }

  Future<List<SupportRoleUserModel>?> fetchRoleUsersList(String roleId) async {
    return processRequest(() => _supportRepository.getRoleUsersList(roleId: roleId));
  }

  Future<GuardDefaultSiteModel?> fetchGuardDefaultSite(String ticketId) async {
    return processRequest<GuardDefaultSiteModel?>(() => _supportRepository.getGuardDefaultSite(ticketId: ticketId));
  }

  Future<List<TicketEscalationHistoryItem>?> fetchEscalationHistory(String ticketId) async {
    return processRequest(() => _supportRepository.getEscalationHistory(ticketId: ticketId));
  }

  Future<bool?> approveTicket({
    required String ticketId,
    required int assignType,
    required String assignTo,
    required String assignmentNotes,
    List<String>? assignToUserIds,
    LoadingHandlerCallback? loadingHandler,
  }) async {
    final result = await processRequest(
      () => _supportRepository.approveTicket(
        ticketId: ticketId,
        assignType: assignType,
        assignTo: assignTo,
        assignmentNotes: assignmentNotes,
        assignToUserIds: assignToUserIds,
      ),
      loadingHandler: loadingHandler,
    );

    if (result ?? false) {
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      await onRefresh();
    }

    return result;
  }

  Future<bool?> assignTicket({
    required String ticketId,
    required int assignType,
    required String assignTo,
    required String assignmentNotes,
    List<String>? assignToUserIds,
    LoadingHandlerCallback? loadingHandler,
  }) async {
    final result = await processRequest(
      () => _supportRepository.assignTicket(
        ticketId: ticketId,
        assignType: assignType,
        assignTo: assignTo,
        assignmentNotes: assignmentNotes,
        assignToUserIds: assignToUserIds,
      ),
      loadingHandler: loadingHandler,
    );

    if (result ?? false) {
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      await onRefresh();
    }

    return result;
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
