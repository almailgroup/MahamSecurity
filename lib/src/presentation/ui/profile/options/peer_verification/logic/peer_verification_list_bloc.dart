import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_list_state.dart';

base class PeerVerificationListBloc extends PaginationListBloc<PeerVerificationModel> {
  PeerVerificationListBloc(
    super.initialState, {
    required PeerVerificationRepository repository,
    required this.loadingHandler,
    required this.loadSites,
  }) : _repository = repository {
    on<SearchPeerVerificationList>(_onSearch);
    on<DebouncedSearchPeerVerificationList>(_performSearch);
    on<ApplyPeerVerificationFilter>(_onApplyFilter);
    on<ClearPeerVerificationFilters>(_onClearFilters);
    if (loadSites) unawaited(_loadFilterSites());
  }

  final PeerVerificationRepository _repository;
  final LoadingHandler loadingHandler;
  final bool loadSites;

  Timer? _debounce;
  String? search;
  int? statusFilter;
  String? siteFilter;
  String? fromDateFilter;
  String? toDateFilter;
  List<SiteData> siteOptions = const [];

  bool get isFilterApplied =>
      statusFilter != null ||
      (siteFilter != null && siteFilter!.isNotEmpty) ||
      fromDateFilter != null ||
      toDateFilter != null;

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  @override
  Future<List<PeerVerificationModel>> fetchListData(int page) {
    return _repository.getPeerVerifications(
      page: page,
      limit: pageSize,
      search: search,
      siteId: siteFilter,
      status: statusFilter,
      fromDate: fromDateFilter,
      toDate: toDateFilter,
    );
  }

  Future<void> _loadFilterSites() async {
    try {
      siteOptions = await _repository.getFilterSites();
    } catch (_) {
      siteOptions = const [];
    }
  }

  FutureOr<void> _onSearch(SearchPeerVerificationList event, Emitter<PeerVerificationListState> emit) {
    final searchQuery = event.query.trim();
    search = searchQuery.isEmpty ? null : searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchPeerVerificationList());
    });
  }

  Future<void> _performSearch(DebouncedSearchPeerVerificationList event, Emitter<PeerVerificationListState> emit) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  FutureOr<void> _onApplyFilter(ApplyPeerVerificationFilter event, Emitter<PeerVerificationListState> emit) {
    statusFilter = event.status;
    siteFilter = event.siteId?.isEmpty ?? true ? null : event.siteId;
    fromDateFilter = event.fromDate?.isEmpty ?? true ? null : event.fromDate;
    toDateFilter = event.toDate?.isEmpty ?? true ? null : event.toDate;
    add(const DebouncedSearchPeerVerificationList());
  }

  FutureOr<void> _onClearFilters(ClearPeerVerificationFilters event, Emitter<PeerVerificationListState> emit) {
    statusFilter = null;
    siteFilter = null;
    fromDateFilter = null;
    toDateFilter = null;
    add(const DebouncedSearchPeerVerificationList());
  }

  Future<bool> closeRequest({required String id, String? reviewNote}) async {
    try {
      await processRequest(
        () => _repository.close(id: id, reviewNote: reviewNote),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(const RefreshPaginationList());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }
}
