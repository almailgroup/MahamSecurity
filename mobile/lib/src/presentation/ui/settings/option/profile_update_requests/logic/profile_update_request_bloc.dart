import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/profile_update_request_repository.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';

base class ProfileUpdateRequestBloc extends PaginationListBloc<ProfileUpdateRequestModel> with HydratedMixin {
  ProfileUpdateRequestBloc({
    required ProfileUpdateRequestRepository repository,
    required CompanyRepository companyRepository,
    required this.loadingHandler,
  }) : _repository = repository,
       _companyRepository = companyRepository,
       super(const ProfileUpdateRequestState()) {
    hydrate();
    on<FilterByStatus>(_onFilterByStatus);
    on<ApproveProfileUpdateRequest>(_onApprove);
    on<RejectProfileUpdateRequest>(_onReject);
    on<SearchRequests>(_onSearchRequests);
    on<FilterRequests>(_onFilterRequests);
    on<GetFilterSites>(_onGetFilterSites);
  }

  @override
  Future<void> onRefreshPaginationList(
    RefreshPaginationList event,
    Emitter<PaginationListState<ProfileUpdateRequestModel>> emit,
  ) async {
    emit(ProfileUpdateRequestState(loading: true, selectedStatus: selectedStatus, reachAtEnd: false));
    add(const FetchPaginationList());
  }

  final ProfileUpdateRequestRepository _repository;
  final CompanyRepository _companyRepository;
  final LoadingHandler loadingHandler;

  ProfileUpdateRequestRepository get repository => _repository;

  /// Currently active status filter (null = All)
  CompanyProfileUpdateRequestStatus? get selectedStatus => (state as ProfileUpdateRequestState).selectedStatus;

  @override
  Future<List<ProfileUpdateRequestModel>> fetchListData(int page) => _repository.getRequests(
    status: selectedStatus?.value,
    companyStatus: companyStatusFilter,
    siteStatus: siteStatusFilter,
    siteId: siteIdFilter,
    search: searchQuery,
    fromDate: fromDateFilter,
    toDate: toDateFilter,
    page: page,
  );

  // ─── Filter by status tab ────────────────────────────────────────────────

  Future<void> _onFilterByStatus(
    FilterByStatus event,
    Emitter<PaginationListState<ProfileUpdateRequestModel>> emit,
  ) async {
    emit(
      (state as ProfileUpdateRequestState).copyWith(selectedStatus: event.status, clearStatus: event.status == null),
    );
    add(const RefreshPaginationList());
  }

  // ─── Approve ─────────────────────────────────────────────────────────────

  Future<bool> approveRequest({required String requestId}) async {
    try {
      await processRequest(
        () => _repository.approveRequest(requestId: requestId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(ApproveProfileUpdateRequest(requestId));
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<void> _onApprove(
    ApproveProfileUpdateRequest event,
    Emitter<PaginationListState<ProfileUpdateRequestModel>> emit,
  ) async {
    _updateItemStatus(emit, event.requestId, CompanyProfileUpdateRequestStatus.approved);
  }

  // ─── Reject ──────────────────────────────────────────────────────────────

  Future<bool> rejectRequest({
    required String requestId,
    required String rejectionReason,
  }) async {
    try {
      await processRequest(
        () => _repository.rejectRequest(requestId: requestId, rejectionReason: rejectionReason),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(RejectProfileUpdateRequest(requestId, rejectionReason));
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<void> _onReject(
    RejectProfileUpdateRequest event,
    Emitter<PaginationListState<ProfileUpdateRequestModel>> emit,
  ) async {
    _updateItemStatus(
      emit,
      event.requestId,
      CompanyProfileUpdateRequestStatus.rejected,
      rejectionReason: event.rejectionReason,
    );
  }

  // ─── Search & Custom Filters ──────────────────────────────────────────────

  String searchQuery = '';
  int? companyStatusFilter;
  int? siteStatusFilter;
  String? siteIdFilter;
  String? fromDateFilter;
  String? toDateFilter;
  List<SiteData> siteList = const [];

  bool get isFilterApplied => companyStatusFilter != null || siteStatusFilter != null || siteIdFilter != null || fromDateFilter != null || toDateFilter != null;

  FutureOr<void> _onSearchRequests(SearchRequests event, Emitter<PaginationListState<ProfileUpdateRequestModel>> emit) {
    searchQuery = event.query;
    add(const RefreshPaginationList());
  }

  FutureOr<void> _onFilterRequests(FilterRequests event, Emitter<PaginationListState<ProfileUpdateRequestModel>> emit) {
    companyStatusFilter = event.companyStatus;
    siteStatusFilter = event.siteStatus;
    siteIdFilter = event.siteId;
    fromDateFilter = event.fromDate;
    toDateFilter = event.toDate;
    add(const RefreshPaginationList());
  }

  Future<void> _onGetFilterSites(
    GetFilterSites event,
    Emitter<PaginationListState<ProfileUpdateRequestModel>> emit,
  ) async {
    try {
      final sites = await _companyRepository.getSiteList(page: 0, limit: 0);
      siteList = sites;
      emit(state.copyWith());
    } catch (_) {
      // ignore
    }
  }

  // ─── Local list update (no full reload) ──────────────────────────────────

  void _updateItemStatus(
    Emitter<PaginationListState<ProfileUpdateRequestModel>> emit,
    String requestId,
    CompanyProfileUpdateRequestStatus newStatus, {
    String? rejectionReason,
  }) {
    final list = List<ProfileUpdateRequestModel>.from(state.data);
    final index = list.indexWhere((e) => e.id == requestId);
    if (index != -1) {
      list[index] = list[index].copyWith(
        companyStatus: newStatus.value,
        rejectionReason: rejectionReason ?? list[index].rejectionReason,
      );
      emit((state as ProfileUpdateRequestState).copyWith(data: list));
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
    }
  }

  @override
  PaginationListState<ProfileUpdateRequestModel>? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List).map((e) => ProfileUpdateRequestModel.fromJson(e as Map<String, dynamic>)).toList();
        return (state as ProfileUpdateRequestState).copyWith(data: data);
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(PaginationListState<ProfileUpdateRequestModel> state) {
    if (isFilterApplied || searchQuery.isNotEmpty || selectedStatus != null) {
      clear();
      return null;
    }
    return {
      'data': state.data.map((e) => e.toJson()).toList(),
    };
  }
}
