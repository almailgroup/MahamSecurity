import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/account_delete_request_model.dart';
import 'package:security_saas/src/data/repository/account_delete_request_repository.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'account_delete_request_event.dart';

base class AccountDeleteRequestListBloc extends PaginationListBloc<AccountDeleteRequestModel> {
  AccountDeleteRequestListBloc({
    required AccountDeleteRequestRepository repository,
    required this.loadingHandler,
    this.requesterUserType,
  }) : _repository = repository,
       super(const PaginationListState<AccountDeleteRequestModel>()) {
    on<SearchAccountDeleteRequests>(_onSearchRequests);
  }

  final AccountDeleteRequestRepository _repository;
  final LoadingHandler loadingHandler;
  final int? requesterUserType;

  AccountDeleteRequestRepository get repository => _repository;

  String _searchQuery = '';
  
  String get searchQuery => _searchQuery;

  FutureOr<void> _onSearchRequests(SearchAccountDeleteRequests event, Emitter<PaginationListState<AccountDeleteRequestModel>> emit) {
    _searchQuery = event.query;
    add(const RefreshPaginationList());
  }

  @override
  Future<List<AccountDeleteRequestModel>> fetchListData(int page) {
    return _repository.getRequests(
      page: page,
      limit: pageSize,
      search: _searchQuery,
      requesterUserType: requesterUserType,
    );
  }

  Future<bool> approveRequest(String requestId) async {
    try {
      await processRequest(
        () => _repository.approveRequest(requestId: requestId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(const RefreshPaginationList());
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> rejectRequest({
    required String requestId,
    required String rejectReason,
  }) async {
    try {
      await processRequest(
        () => _repository.rejectRequest(
          requestId: requestId,
          rejectReason: rejectReason,
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(const RefreshPaginationList());
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }
}
